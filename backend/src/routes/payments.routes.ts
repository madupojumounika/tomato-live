import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query, withTransaction } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { insertOutboxEvent, resolveOrderUuid } from '../services/outbox.service.js';
import { AppError, paramStr } from '../utils/errors.js';

export const paymentsRouter = Router();

const webhookBodySchema = z.object({
  id: z.string().min(1).optional(),
  webhookId: z.string().min(1).optional(),
  eventId: z.string().min(1).optional(),
  type: z.string().min(1).optional(),
  eventType: z.string().min(1).optional(),
  event: z.string().min(1).optional(),
  data: z
    .object({
      order_id: z.union([z.string(), z.number()]).optional(),
      orderId: z.union([z.string(), z.number()]).optional(),
      amount: z.number().nonnegative().optional()
    })
    .optional(),
  orderId: z.union([z.string(), z.number()]).optional(),
  order_id: z.union([z.string(), z.number()]).optional(),
  status: z.enum(['PAID', 'SUCCEEDED', 'FAILED', 'REFUNDED']).optional(),
  amountCents: z.number().int().nonnegative().optional()
});

function verifyWebhookSignature(
  rawBody: Buffer,
  xSignatureHeader: string | undefined,
  fallbackSigHeader: string | undefined,
  fallbackTsHeader?: string
): boolean {
  const secret = env.PAYMENT_WEBHOOK_SECRET;
  const nowSec = Math.floor(Date.now() / 1000);

  if (xSignatureHeader && xSignatureHeader.includes('v1=')) {
    const parts = Object.fromEntries(
      xSignatureHeader.split(',').map((part) => {
        const idx = part.indexOf('=');
        return idx === -1
          ? [part.trim(), '']
          : [part.slice(0, idx).trim(), part.slice(idx + 1).trim()];
      })
    );

    const tStr = parts.t;
    const v1Hex = parts.v1;
    if (!tStr || !v1Hex) return false;

    const ts = Number(tStr);
    if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > env.PAYMENT_WEBHOOK_TOLERANCE_SEC) {
      return false;
    }

    const signedPayload = `${tStr}.${rawBody.toString('utf8')}`;
    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(signedPayload)
      .digest('hex');

    const sigBuf = Buffer.from(v1Hex, 'hex');
    const expBuf = Buffer.from(expectedHex, 'hex');
    return sigBuf.length > 0 && sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  }

  const rawHeader = xSignatureHeader ?? fallbackSigHeader;
  if (!rawHeader) return false;

  if (fallbackTsHeader) {
    const ts = Number(fallbackTsHeader);
    if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > env.PAYMENT_WEBHOOK_TOLERANCE_SEC) {
      return false;
    }
  }

  const normalizedSig = rawHeader.replace(/^sha256=/i, '').replace(/^v1=/i, '').trim();
  const payloadToSign = fallbackTsHeader ? `${fallbackTsHeader}.${rawBody.toString('utf8')}` : rawBody;
  const expectedHex = crypto.createHmac('sha256', secret).update(payloadToSign).digest('hex');

  const sigBuf = Buffer.from(normalizedSig, 'hex');
  const expBuf = Buffer.from(expectedHex, 'hex');
  return sigBuf.length > 0 && sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

paymentsRouter.post('/webhook', async (req, res, next) => {
  try {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    const xSigRaw = req.headers['x-signature'];
    const customSigRaw = req.headers[env.PAYMENT_WEBHOOK_SIGNATURE_HEADER.toLowerCase()];
    const tsRaw = req.headers[env.PAYMENT_WEBHOOK_TIMESTAMP_HEADER.toLowerCase()];

    const xSig = Array.isArray(xSigRaw) ? xSigRaw[0] : xSigRaw;
    const customSig = Array.isArray(customSigRaw) ? customSigRaw[0] : customSigRaw;
    const ts = Array.isArray(tsRaw) ? tsRaw[0] : tsRaw;

    const isValid = verifyWebhookSignature(rawBody, xSig, customSig, ts);
    if (!isValid) {
      await query(
        `INSERT INTO payment_webhooks (webhook_id, event_type, signature_valid, payload, status)
         VALUES ($1, 'INVALID_SIGNATURE', FALSE, $2::jsonb, 'REJECTED')
         ON CONFLICT (webhook_id) DO NOTHING`,
        [`invalid-${crypto.randomUUID()}`, JSON.stringify(req.body ?? {})]
      ).catch(() => {});

      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Invalid or expired payment webhook signature');
    }

    const parsed = webhookBodySchema.parse(req.body);
    const webhookId =
      parsed.id ??
      parsed.webhookId ??
      parsed.eventId ??
      crypto.createHash('sha256').update(rawBody).digest('hex');

    const rawEventType = parsed.type ?? parsed.eventType ?? parsed.event ?? 'payment.succeeded';
    const eventType = rawEventType.toUpperCase();
    const rawOrderRef = parsed.data?.order_id ?? parsed.data?.orderId ?? parsed.orderId ?? parsed.order_id;

    if (!rawOrderRef) {
      throw new AppError(400, 'MISSING_ORDER_ID', 'Webhook payload must include data.order_id or orderId');
    }

    const orderUuid = await resolveOrderUuid(String(rawOrderRef));
    if (!orderUuid) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order referenced by webhook was not found');
    }

    const result = await withTransaction(async (client) => {
      const insertHook = await client.query(
        `INSERT INTO payment_webhooks (webhook_id, event_type, order_id, signature_valid, payload, status)
         VALUES ($1, $2, $3, TRUE, $4::jsonb, 'PROCESSED')
         ON CONFLICT (webhook_id) DO NOTHING
         RETURNING id`,
        [webhookId, eventType, orderUuid, JSON.stringify(req.body)]
      );

      if (insertHook.rowCount === 0) {
        return { duplicate: true, orderId: orderUuid };
      }

      const orderRes = await client.query<{
        id: string;
        order_number: number;
        status: string;
        payment_status: string;
        total_cents: number;
      }>(
        'SELECT id, order_number, status, payment_status, total_cents FROM orders WHERE id = $1 FOR UPDATE',
        [orderUuid]
      );
      const order = orderRes.rows[0];
      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
      }

      const succeeded =
        parsed.status === 'PAID' ||
        parsed.status === 'SUCCEEDED' ||
        eventType.includes('SUCCEED') ||
        eventType.includes('PAID') ||
        eventType.includes('CONFIRMED');

      const failed = parsed.status === 'FAILED' || eventType.includes('FAIL');

      if (succeeded) {
        if (order.status === 'CANCELLED') {
          throw new AppError(409, 'ORDER_CANCELLED', 'Cannot apply payment webhook to a cancelled order');
        }

        const providedAmount = parsed.data?.amount ?? parsed.amountCents;
        if (
          typeof providedAmount === 'number' &&
          Math.round(providedAmount) !== Number(order.total_cents)
        ) {
          throw new AppError(
            400,
            'PAYMENT_AMOUNT_MISMATCH',
            `Webhook payment amount (${providedAmount}) does not match order total (${order.total_cents})`
          );
        }

        const nextStatus =
          order.status === 'PLACED' || order.status === 'CREATED' || order.status === 'PAYMENT_PENDING'
            ? 'CONFIRMED'
            : order.status;

        await client.query(
          `UPDATE orders
           SET payment_status = 'PAID',
               status = $2,
               confirmed_at = COALESCE(confirmed_at, NOW()),
               updated_at = NOW()
           WHERE id = $1`,
          [order.id, nextStatus]
        );

        await client.query(
          `INSERT INTO order_events (order_id, event_type, from_status, to_status, actor_role, metadata)
           VALUES ($1, 'PAYMENT_CONFIRMED', $2, $3, 'SYSTEM', $4::jsonb)`,
          [order.id, order.status, nextStatus, JSON.stringify({ webhookId, eventType })]
        );

        await insertOutboxEvent(client, 'order', order.id, 'PAYMENT_CONFIRMED', {
          orderId: order.id,
          orderNumber: order.order_number,
          status: nextStatus,
          paymentStatus: 'PAID'
        });

        return { duplicate: false, orderId: order.id, status: nextStatus, paymentStatus: 'PAID' };
      }

      if (failed) {
        await client.query(
          `UPDATE orders SET payment_status = 'FAILED', updated_at = NOW() WHERE id = $1`,
          [order.id]
        );
        await client.query(
          `INSERT INTO order_events (order_id, event_type, from_status, to_status, actor_role, metadata)
           VALUES ($1, 'PAYMENT_FAILED', $2, $2, 'SYSTEM', $3::jsonb)`,
          [order.id, order.status, JSON.stringify({ webhookId, eventType })]
        );
        return { duplicate: false, orderId: order.id, status: order.status, paymentStatus: 'FAILED' };
      }

      return { duplicate: false, orderId: order.id, status: order.status, paymentStatus: order.payment_status };
    });

    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post('/demo-pay/:orderId', authenticate, async (req, res, next) => {
  try {
    const orderUuid = await resolveOrderUuid(paramStr(req.params.orderId));
    if (!orderUuid) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    const result = await withTransaction(async (client) => {
      const orderRes = await client.query<{
        id: string;
        order_number: number;
        customer_id: string;
        status: string;
        total_cents: number;
      }>('SELECT id, order_number, customer_id, status, total_cents FROM orders WHERE id = $1 FOR UPDATE', [
        orderUuid
      ]);
      const order = orderRes.rows[0];
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
      if (req.user!.role !== 'ADMIN' && order.customer_id !== req.user!.id) {
        throw new AppError(403, 'FORBIDDEN', 'Not allowed to pay for this order');
      }

      const webhookId = `demo-pay-${order.id}-${Date.now()}`;
      const nextStatus =
        order.status === 'PLACED' || order.status === 'CREATED' || order.status === 'PAYMENT_PENDING'
          ? 'CONFIRMED'
          : order.status;

      await client.query(
        `INSERT INTO payment_webhooks (webhook_id, event_type, order_id, signature_valid, payload, status)
         VALUES ($1, 'PAYMENT.SUCCEEDED', $2, TRUE, $3::jsonb, 'PROCESSED')`,
        [webhookId, order.id, JSON.stringify({ orderId: order.id, amountCents: order.total_cents, demo: true })]
      );

      await client.query(
        `UPDATE orders
         SET payment_status = 'PAID',
             status = $2,
             confirmed_at = COALESCE(confirmed_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [order.id, nextStatus]
      );

      await client.query(
        `INSERT INTO order_events (order_id, event_type, from_status, to_status, actor_id, actor_role, metadata)
         VALUES ($1, 'PAYMENT_CONFIRMED', $2, $3, $4, $5, $6::jsonb)`,
        [order.id, order.status, nextStatus, req.user!.id, req.user!.role, JSON.stringify({ webhookId })]
      );

      await insertOutboxEvent(client, 'order', order.id, 'PAYMENT_CONFIRMED', {
        orderId: order.id,
        orderNumber: order.order_number,
        status: nextStatus,
        paymentStatus: 'PAID'
      });

      return { orderId: order.id, status: nextStatus, paymentStatus: 'PAID', webhookId };
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/webhooks', authenticate, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT pw.*, o.order_number, o.total_cents, o.payment_status
       FROM payment_webhooks pw
       LEFT JOIN orders o ON o.id = pw.order_id
       ORDER BY pw.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, webhooks: rows });
  } catch (err) {
    next(err);
  }
});
