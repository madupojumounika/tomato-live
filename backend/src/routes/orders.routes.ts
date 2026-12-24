import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';
import {
  createOrderIdempotent,
  getOrderDetailsAuthorized,
  transitionOrderStatus
} from '../services/order.service.js';
import { OrderStatus } from '../types/domain.js';
import { paramStr } from '../utils/errors.js';

export const ordersRouter = Router();

const rawItemSchema = z.object({
  menuItemId: z.string().uuid().optional(),
  menu_item_id: z.string().uuid().optional(),
  name: z.string().min(1).optional(),
  quantity: z.number().int().min(1).max(50).optional(),
  qty: z.number().int().min(1).max(50).optional(),
  unitPriceCents: z.number().int().nonnegative().optional(),
  unit_price_cents: z.number().int().nonnegative().optional(),
  price: z.number().nonnegative().optional(),
  customizations: z
    .array(
      z.object({
        group: z.string(),
        option: z.string(),
        priceDeltaCents: z.number().int().optional()
      })
    )
    .optional()
});

const createOrderSchema = z.object({
  restaurantId: z.string().uuid().optional(),
  restaurant_id: z.string().uuid().optional(),
  items: z.array(rawItemSchema).min(1),
  deliveryAddress: z.string().min(2).max(300).optional(),
  delivery_address: z.string().min(2).max(300).optional(),
  deliveryLat: z.number().min(-90).max(90).optional(),
  deliveryLng: z.number().min(-180).max(180).optional(),
  delivery_lat: z.number().min(-90).max(90).optional(),
  delivery_lng: z.number().min(-180).max(180).optional(),
  delivery: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      address: z.string().optional()
    })
    .optional(),
  notes: z.string().max(500).optional()
});

const statusUpdateSchema = z.object({
  status: z.enum([
    'PLACED',
    'CREATED',
    'PAYMENT_PENDING',
    'CONFIRMED',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'DISPATCHING',
    'RIDER_ASSIGNED',
    'PICKED_UP',
    'ON_THE_WAY',
    'DELIVERED',
    'CANCELLED'
  ]),
  reason: z.string().max(300).optional()
});

ordersRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : null;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : null;
    const limit = Math.min(Number(req.query.limit ?? 50) || 50, 100);
    const offset = Math.max(Number(req.query.offset ?? 0) || 0, 0);

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (req.user!.role === 'CUSTOMER') {
      params.push(req.user!.id);
      conditions.push(`o.customer_id = $${params.length}`);
    } else if (req.user!.role === 'RESTAURANT') {
      params.push(req.user!.id);
      conditions.push(`r.owner_user_id = $${params.length}`);
    } else if (req.user!.role === 'RIDER') {
      params.push(req.user!.riderId ?? '00000000-0000-0000-0000-000000000000');
      conditions.push(`o.assigned_rider_id = $${params.length}`);
    }

    if (statusFilter) {
      params.push(statusFilter);
      conditions.push(`o.status = $${params.length}`);
    }

    if (search) {
      params.push(`%${search.replace(/^#/, '')}%`);
      conditions.push(
        `(CAST(o.order_number AS TEXT) ILIKE $${params.length} OR r.name ILIKE $${params.length} OR cu.name ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit, offset);

    const { rows } = await query(
      `SELECT o.*,
              r.name AS restaurant_name, r.address AS restaurant_address,
              r.lat AS restaurant_lat, r.lng AS restaurant_lng,
              cu.name AS customer_name,
              ru.name AS rider_name
       FROM orders o
       JOIN restaurants r ON r.id = o.restaurant_id
       JOIN users cu ON cu.id = o.customer_id
       LEFT JOIN riders rd ON rd.id = o.assigned_rider_id
       LEFT JOIN users ru ON ru.id = rd.user_id
       ${whereClause}
       ORDER BY o.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({ success: true, orders: rows });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/', authenticate, async (req, res, next) => {
  try {
    const raw = createOrderSchema.parse(req.body);
    const restaurantId = raw.restaurantId ?? raw.restaurant_id;
    if (!restaurantId) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'restaurantId is required' }
      });
      return;
    }

    let fallbackLat = 12.9716;
    let fallbackLng = 77.5946;
    if (
      raw.deliveryLat === undefined &&
      raw.delivery_lat === undefined &&
      raw.delivery?.lat === undefined
    ) {
      const rRes = await query<{ lat: number; lng: number }>(
        'SELECT lat, lng FROM restaurants WHERE id = $1',
        [restaurantId]
      );
      if (rRes.rows[0]) {
        fallbackLat = rRes.rows[0].lat + 0.01;
        fallbackLng = rRes.rows[0].lng + 0.01;
      }
    }

    const normalized = {
      restaurantId,
      items: raw.items.map((it) => ({
        menuItemId: it.menuItemId ?? it.menu_item_id,
        name: it.name,
        quantity: it.quantity ?? it.qty ?? 1,
        unitPriceCents:
          it.unitPriceCents ??
          it.unit_price_cents ??
          (typeof it.price === 'number' ? Math.round(it.price * 100) : undefined),
        customizations: it.customizations
      })),
      deliveryAddress:
        raw.deliveryAddress ?? raw.delivery_address ?? raw.delivery?.address ?? 'Customer Delivery Location',
      deliveryLat: raw.deliveryLat ?? raw.delivery_lat ?? raw.delivery?.lat ?? fallbackLat,
      deliveryLng: raw.deliveryLng ?? raw.delivery_lng ?? raw.delivery?.lng ?? fallbackLng,
      notes: raw.notes
    };

    const idempotencyKey =
      (typeof req.headers['idempotency-key'] === 'string' && req.headers['idempotency-key'].trim()) ||
      undefined;

    const result = await createOrderIdempotent(req.user!, normalized, idempotencyKey);
    res.status(result.statusCode).json({
      ...result.body,
      idempotentReplay: result.replayed
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id', authenticate, async (req, res, next) => {
  try {
    const order = await getOrderDetailsAuthorized(paramStr(req.params.id), req.user!);
    res.json({
      success: true,
      id: order.id,
      status: order.status,
      total: Number(order.total_cents),
      order: {
        ...order,
        total: Number(order.total_cents)
      }
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/:id/status', authenticate, async (req, res, next) => {
  try {
    const body = statusUpdateSchema.parse(req.body);
    const updated = await transitionOrderStatus(
      paramStr(req.params.id),
      body.status as OrderStatus,
      req.user!,
      body.reason
    );
    res.json({
      success: true,
      id: updated.id,
      status: updated.status,
      total: Number(updated.total_cents),
      order: {
        ...updated,
        total: Number(updated.total_cents)
      }
    });
  } catch (err) {
    next(err);
  }
});
