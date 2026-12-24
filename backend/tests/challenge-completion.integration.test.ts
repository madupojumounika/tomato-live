import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { runMigrations } from '../src/db/migrate.js';
import { pool, query } from '../src/db/pool.js';
import { redis, redisPub, redisSub } from '../src/db/redis.js';
import {
  acceptOfferAtomic,
  dispatchOrder,
  findRankedCandidates,
  markSilentRidersOffline,
  rejectOfferAndReassign
} from '../src/services/dispatch.service.js';
import { processOutboxBatch } from '../src/workers/outbox.relay.js';

const app = createApp();

function signWebhook(
  body: Record<string, unknown>,
  timestampSec = Math.floor(Date.now() / 1000),
  secret = env.PAYMENT_WEBHOOK_SECRET
): { raw: string; header: string } {
  const raw = JSON.stringify(body);
  const v1 = crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${raw}`)
    .digest('hex');
  return { raw, header: `t=${timestampSec},v1=${v1}` };
}

describe('Tomato Live — M1-M7, SSE End-to-End, Webhook & AI Support Verification', () => {
  let customer1Id = '';
  let customer1Token = '';
  let customer2Token = '';
  let zeroOrderCustomerToken = '';
  let restaurant1Id = '';
  let restaurant1Token = '';
  let restaurant2Token = '';
  let rider1Id = '';
  let rider1Token = '';
  let rider2Id = '';
  let rider2Token = '';

  beforeAll(async () => {
    await runMigrations();
    const evalRes = await request(app)
      .post('/api/eval/actors')
      .send({
        riders: 2,
        restaurants: 2,
        customers: 3,
        near: { lat: 17.42, lng: 78.44 },
        rider_capacity: 1
      })
      .expect(201);

    customer1Id = evalRes.body.customers[0].id;
    customer1Token = evalRes.body.customers[0].token;
    customer2Token = evalRes.body.customers[1].token;
    zeroOrderCustomerToken = evalRes.body.customers[2].token;

    restaurant1Id = evalRes.body.restaurants[0].id;
    restaurant1Token = evalRes.body.restaurants[0].token;
    restaurant2Token = evalRes.body.restaurants[1].token;

    rider1Id = evalRes.body.riders[0].id;
    rider1Token = evalRes.body.riders[0].token;
    rider2Id = evalRes.body.riders[1].id;
    rider2Token = evalRes.body.riders[1].token;
  });

  afterAll(async () => {
    await Promise.allSettled([redis.quit(), redisPub.quit(), redisSub.quit(), pool.end()]);
  });

  it('M1: enforces JWT auth, role guards, cross-actor ownership, and consistent validation error format', async () => {
    const noAuth = await request(app).get('/api/orders').expect(401);
    expect(noAuth.body.success).toBe(false);
    expect(noAuth.body.error.code).toBe('UNAUTHORIZED');

    await request(app)
      .get('/api/orders')
      .set('Authorization', 'Bearer forged.jwt.token')
      .expect(401);

    const adminForbidden = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(403);
    expect(adminForbidden.body.error.code).toBe('FORBIDDEN');

    await request(app)
      .post(`/api/restaurants/${restaurant1Id}/menu`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ name: 'Unauthorized Dish', priceCents: 12000 })
      .expect(403);

    await request(app)
      .post(`/api/restaurants/${restaurant1Id}/menu`)
      .set('Authorization', `Bearer ${restaurant2Token}`)
      .send({ name: 'Cross Owner Dish', priceCents: 12000 })
      .expect(403);

    await request(app)
      .post(`/api/riders/${rider1Id}/location`)
      .set('Authorization', `Bearer ${rider2Token}`)
      .send({ lat: 17.42, lng: 78.44 })
      .expect(403);

    const invalidOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ restaurantId: 'not-a-uuid', items: [] })
      .expect(400);
    expect(invalidOrder.body.success).toBe(false);
    expect(invalidOrder.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('M2 & M6: rejects stale webhook timestamps, rejects amount mismatches, and enforces cancellation rules', async () => {
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        restaurantId: restaurant1Id,
        items: [{ name: 'Strict Webhook Meal', quantity: 1, unitPriceCents: 30000 }],
        deliveryAddress: 'Banjara Hills, Hyderabad',
        deliveryLat: 17.428,
        deliveryLng: 78.45
      })
      .expect(201);

    const orderId = orderRes.body.id as string;
    const expectedTotal = Number(orderRes.body.total);
    expect(expectedTotal).toBe(33500);

    const expiredTs = Math.floor(Date.now() / 1000) - env.PAYMENT_WEBHOOK_TOLERANCE_SEC - 120;
    const staleSigned = signWebhook(
      { id: `evt-stale-${orderId}`, type: 'payment.succeeded', data: { order_id: orderId, amount: expectedTotal } },
      expiredTs
    );
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', staleSigned.header)
      .send(staleSigned.raw)
      .expect(401);

    const mismatchSigned = signWebhook({
      id: `evt-mismatch-${orderId}`,
      type: 'payment.succeeded',
      data: { order_id: orderId, amount: expectedTotal - 1000 }
    });
    const mismatchRes = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', mismatchSigned.header)
      .send(mismatchSigned.raw)
      .expect(400);
    expect(mismatchRes.body.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');

    const unpaidCheck = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    expect(unpaidCheck.body.order.payment_status).toBe('PENDING');

    const validSigned = signWebhook({
      id: `evt-valid-${orderId}`,
      type: 'payment.succeeded',
      data: { order_id: orderId, amount: expectedTotal }
    });
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', validSigned.header)
      .send(validSigned.raw)
      .expect(200);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ status: 'CANCELLED', reason: 'Changed my mind' })
      .expect(200);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurant1Token}`)
      .send({ status: 'ACCEPTED' })
      .expect(409);

    const order2Res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        restaurantId: restaurant1Id,
        items: [{ name: 'Kitchen Locked Meal', quantity: 1, unitPriceCents: 25000 }],
        deliveryAddress: 'Madhapur, Hyderabad',
        deliveryLat: 17.431,
        deliveryLng: 78.445
      })
      .expect(201);
    const o2Id = order2Res.body.id as string;
    const pay2 = signWebhook({
      id: `evt-pay2-${o2Id}`,
      type: 'payment.succeeded',
      data: { order_id: o2Id, amount: order2Res.body.total }
    });
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', pay2.header)
      .send(pay2.raw)
      .expect(200);
    await request(app)
      .post(`/api/orders/${o2Id}/status`)
      .set('Authorization', `Bearer ${restaurant1Token}`)
      .send({ status: 'PREPARING' })
      .expect(200);

    const lateCancel = await request(app)
      .post(`/api/orders/${o2Id}/status`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ status: 'CANCELLED' })
      .expect(409);
    expect(lateCancel.body.error.code).toBe('CANCELLATION_NOT_ALLOWED');
  });

  it('M3 & M4: throttles redundant DB location writes on 5s stationary pings, async-queues dispatch, and reassigns on reject', async () => {
    const ping1 = await request(app)
      .post(`/api/riders/${rider1Id}/location`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ lat: 17.4201, lng: 78.4401 })
      .expect(200);
    expect(ping1.body.dbSynced).toBe(true);

    const countBefore = await query<{ cnt: number }>(
      'SELECT COUNT(*)::int AS cnt FROM rider_locations WHERE rider_id = $1',
      [rider1Id]
    );

    const ping2 = await request(app)
      .post(`/api/riders/${rider1Id}/location`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ lat: 17.42011, lng: 78.44011 })
      .expect(200);
    expect(ping2.body.dbSynced).toBe(false);
    expect(ping2.body.historyLogged).toBe(false);

    const countAfter = await query<{ cnt: number }>(
      'SELECT COUNT(*)::int AS cnt FROM rider_locations WHERE rider_id = $1',
      [rider1Id]
    );
    expect(countAfter.rows[0].cnt).toBe(countBefore.rows[0].cnt);

    const ping3 = await request(app)
      .post(`/api/riders/${rider1Id}/location`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ lat: 17.4215, lng: 78.4415 })
      .expect(200);
    expect(ping3.body.dbSynced).toBe(true);

    await request(app)
      .post(`/api/riders/${rider2Id}/location`)
      .set('Authorization', `Bearer ${rider2Token}`)
      .send({ lat: 17.424, lng: 78.444 })
      .expect(200);

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        restaurantId: restaurant1Id,
        items: [{ name: 'Async Dispatch Platter', quantity: 1, unitPriceCents: 31000 }],
        deliveryAddress: 'Jubilee Hills, Hyderabad',
        deliveryLat: 17.435,
        deliveryLng: 78.455
      })
      .expect(201);
    const orderId = orderRes.body.id as string;

    const payHook = signWebhook({
      id: `evt-async-${orderId}`,
      type: 'payment.succeeded',
      data: { order_id: orderId, amount: orderRes.body.total }
    });
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', payHook.header)
      .send(payHook.raw)
      .expect(200);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurant1Token}`)
      .send({ status: 'ACCEPTED' })
      .expect(200);
    const readyRes = await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurant1Token}`)
      .send({ status: 'READY' })
      .expect(200);

    expect(readyRes.body.status).toBe('READY');
    expect(readyRes.body.order.assigned_rider_id).toBeNull();

    const outboxRes = await query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM outbox_events
       WHERE aggregate_id = $1 AND event_type = 'DISPATCH_REQUESTED'`,
      [orderId]
    );
    expect(outboxRes.rows[0].cnt).toBeGreaterThanOrEqual(1);

    const offer1 = await dispatchOrder(orderId, 1);
    expect(offer1.offered).toBe(true);
    expect(offer1.riderId).toBe(rider1Id);

    await rejectOfferAndReassign(rider1Id, offer1.offerId!, 'BUSY_TEST');
    const offer2 = await dispatchOrder(orderId, 2);
    expect(offer2.offered).toBe(true);
    expect(offer2.riderId).toBe(rider2Id);

    await acceptOfferAtomic(rider2Id, offer2.offerId!);

    await query(
      `UPDATE riders SET last_location_at = NOW() - INTERVAL '75 seconds' WHERE id = $1`,
      [rider1Id]
    );
    await markSilentRidersOffline();
    const candidates = await findRankedCandidates(17.42, 78.44);
    expect(candidates.some((c) => c.riderId === rider1Id)).toBe(false);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${rider2Token}`)
      .send({ status: 'PICKED_UP' })
      .expect(200);
    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${rider2Token}`)
      .send({ status: 'DELIVERED' })
      .expect(200);
  });

  it('M5 & M7: streams real-time SSE location, ETA updates & DELIVERED, and grounds AI support + delay classification', async () => {
    await request(app)
      .post(`/api/riders/${rider1Id}/location`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ lat: 17.4202, lng: 78.4402 })
      .expect(200);

    await query(`UPDATE riders SET status = 'OFFLINE' WHERE id = $1`, [rider2Id]);

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        restaurantId: restaurant1Id,
        items: [{ name: 'SSE Live Biryani', quantity: 1, unitPriceCents: 36000 }],
        deliveryAddress: 'HITEC City, Hyderabad',
        deliveryLat: 17.45,
        deliveryLng: 78.47
      })
      .expect(201);
    const orderId = orderRes.body.id as string;

    const payHook = signWebhook({
      id: `evt-sse-${orderId}`,
      type: 'payment.succeeded',
      data: { order_id: orderId, amount: orderRes.body.total }
    });
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', payHook.header)
      .send(payHook.raw)
      .expect(200);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurant1Token}`)
      .send({ status: 'ACCEPTED' })
      .expect(200);
    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurant1Token}`)
      .send({ status: 'READY' })
      .expect(200);

    const offer = await dispatchOrder(orderId, 1);
    expect(offer.offered).toBe(true);
    expect(offer.riderId).toBe(rider1Id);
    await acceptOfferAtomic(rider1Id, offer.offerId!);
    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ status: 'PICKED_UP' })
      .expect(200);

    const server = app.listen(0);
    const { port } = server.address() as AddressInfo;
    const abortCtrl = new AbortController();
    const receivedSnapshots: Array<Record<string, unknown>> = [];
    const receivedUpdates: Array<Record<string, unknown>> = [];

    const sseRes = await fetch(`http://127.0.0.1:${port}/api/orders/${orderId}/track`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
      signal: abortCtrl.signal
    });
    expect(sseRes.status).toBe(200);
    expect(sseRes.headers.get('content-type')).toContain('text/event-stream');
    expect(sseRes.headers.get('x-accel-buffering')).toBe('no');

    const reader = sseRes.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    const pumpUntil = async (predicate: () => boolean, timeoutMs = 8000) => {
      const deadline = Date.now() + timeoutMs;
      let pendingRead: ReturnType<typeof reader.read> | null = null;
      while (!predicate()) {
        if (Date.now() > deadline) {
          throw new Error(
            `SSE timeout waiting for predicate; snapshots=${receivedSnapshots.length}, updates=${receivedUpdates.length}`
          );
        }
        if (!pendingRead) {
          pendingRead = reader.read();
        }
        const remainingMs = Math.max(50, deadline - Date.now());
        const result = await Promise.race([
          pendingRead,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), Math.min(250, remainingMs)))
        ]);
        if (result) {
          pendingRead = null;
          if (!result.done && result.value) {
            buffer += decoder.decode(result.value, { stream: true });
            const frames = buffer.split('\n\n');
            buffer = frames.pop() ?? '';
            for (const frame of frames) {
              let evtName = 'message';
              let dataLine = '';
              for (const line of frame.split('\n')) {
                if (line.startsWith('event: ')) evtName = line.slice(7).trim();
                if (line.startsWith('data: ')) dataLine += line.slice(6);
              }
              if (dataLine) {
                const parsed = JSON.parse(dataLine) as Record<string, unknown>;
                if (evtName === 'snapshot') receivedSnapshots.push(parsed);
                if (evtName === 'update') receivedUpdates.push(parsed);
              }
            }
          }
        }
      }
    };

    try {
      await pumpUntil(() => receivedSnapshots.length >= 1);
      const initialEta = Number(receivedSnapshots[0].etaMinutes);
      const initialDist = Number(receivedSnapshots[0].distanceRemainingKm);
      expect(initialDist).toBeGreaterThan(1);

      await request(app)
        .post(`/api/riders/${rider1Id}/location`)
        .set('Authorization', `Bearer ${rider1Token}`)
        .send({ lat: 17.446, lng: 78.466 })
        .expect(200);

      await pumpUntil(() =>
        receivedSnapshots.some((s) => Number(s.distanceRemainingKm) < initialDist - 1)
      );
      const closerSnap = receivedSnapshots.find(
        (s) => Number(s.distanceRemainingKm) < initialDist - 1
      )!;
      expect(Number(closerSnap.etaMinutes)).toBeLessThan(initialEta);
      expect((closerSnap.rider as Record<string, unknown>).lat).toBe(17.446);
      expect(
        receivedUpdates.some((u) => u.eventType === 'RIDER_LOCATION_UPDATED')
      ).toBe(true);

      const prevKey = env.OPENAI_API_KEY;
      env.OPENAI_API_KEY = '';
      try {
        const askActive = await request(app)
          .post('/api/support/ask')
          .set('Authorization', `Bearer ${customer1Token}`)
          .send({ question: `Where is order ${orderId}?` })
          .expect(200);
        expect(askActive.body.provider).toBe('deterministic-fallback');
        expect(askActive.body.toolsUsed).toContain('lookupOrderTool');
        expect(askActive.body.data.order.status).toBe('PICKED_UP');
        expect(askActive.body.data.order.delayCategory).toBe('ON_TRACK');

        await query(
          `UPDATE riders SET last_location_at = NOW() - INTERVAL '90 seconds' WHERE id = $1`,
          [rider1Id]
        );
        const askLate = await request(app)
          .post('/api/support/ask')
          .set('Authorization', `Bearer ${customer1Token}`)
          .send({ question: `Why is order ${orderId} late?` })
          .expect(200);
        expect(askLate.body.data.order.delayCategory).toBe('STALE_GPS');
        expect(askLate.body.data.order.delayReasons).toContain('STALE_GPS');

        const askMissing = await request(app)
          .post('/api/support/ask')
          .set('Authorization', `Bearer ${customer1Token}`)
          .send({ question: 'Where is order #99999999?' })
          .expect(200);
        expect(askMissing.body.data.orderNotFound).toBe('99999999');
        expect(String(askMissing.body.answer).toLowerCase()).toContain('not found');

        const askEmptyCust = await request(app)
          .post('/api/support/ask')
          .set('Authorization', `Bearer ${zeroOrderCustomerToken}`)
          .send({ question: 'Where is my order?' })
          .expect(200);
        expect(askEmptyCust.body.data.noOrdersForCustomer).toBe(true);

        await request(app)
          .post('/api/support/ask')
          .set('Authorization', `Bearer ${customer2Token}`)
          .send({ question: `Where is order ${orderId}?` })
          .expect(403);

        env.OPENAI_API_KEY = 'sk-test-unavailable';
        const fetchSpy = vi
          .spyOn(globalThis, 'fetch')
          .mockRejectedValueOnce(new Error('OpenAI service unreachable'));
        try {
          const fallbackRes = await request(app)
            .post('/api/support/ask')
            .set('Authorization', `Bearer ${customer1Token}`)
            .send({ question: `Where is order ${orderId}?` })
            .expect(200);
          expect(fallbackRes.body.provider).toBe('deterministic-fallback');
          expect(fallbackRes.body.data.order.orderId).toBe(orderId);
        } finally {
          fetchSpy.mockRestore();
        }
      } finally {
        env.OPENAI_API_KEY = prevKey;
      }

      await request(app)
        .post(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${rider1Token}`)
        .send({ status: 'ON_THE_WAY' })
        .expect(200);
      await request(app)
        .post(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${rider1Token}`)
        .send({ status: 'DELIVERED' })
        .expect(200);

      while ((await processOutboxBatch(100)) > 0) {
        // Drain pending outbox events including DELIVERED status notification
      }
      await pumpUntil(() =>
        receivedSnapshots.some((s) => s.status === 'DELIVERED')
      );
      const deliveredSnap = receivedSnapshots.find((s) => s.status === 'DELIVERED')!;
      expect(deliveredSnap.etaMinutes).toBe(0);
      expect(deliveredSnap.distanceRemainingKm).toBe(0);
    } finally {
      abortCtrl.abort();
      await reader.cancel().catch(() => {});
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('Evaluator gate: disables /api/eval/actors when ENABLE_EVAL_HOOKS=false', async () => {
    const prevFlag = env.ENABLE_EVAL_HOOKS;
    env.ENABLE_EVAL_HOOKS = false;
    try {
      const blocked = await request(app)
        .post('/api/eval/actors')
        .send({ riders: 1, restaurants: 1, customers: 1 })
        .expect(403);
      expect(blocked.body.error.code).toBe('EVAL_HOOKS_DISABLED');
    } finally {
      env.ENABLE_EVAL_HOOKS = prevFlag;
    }
  });
});
