import crypto from 'node:crypto';
import { PoolClient } from 'pg';
import { query, withTransaction } from '../db/pool.js';
import {
  AuthUser,
  ORDER_TRANSITIONS,
  OrderStatus,
  ROLE_ALLOWED_TARGET_STATUSES
} from '../types/domain.js';
import { AppError } from '../utils/errors.js';
import { insertOutboxEvent, resolveOrderUuid } from './outbox.service.js';

export interface SelectedCustomization {
  group: string;
  option: string;
  priceDeltaCents?: number;
}

export interface CreateOrderItemInput {
  menuItemId?: string;
  name?: string;
  quantity: number;
  unitPriceCents?: number;
  customizations?: SelectedCustomization[];
}

export interface CreateOrderInput {
  restaurantId: string;
  items: CreateOrderItemInput[];
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  notes?: string;
  autoConfirmPayment?: boolean;
}

function hashPayload(payload: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export async function createOrderIdempotent(
  user: AuthUser,
  input: CreateOrderInput,
  idempotencyKey?: string
): Promise<{ statusCode: number; body: Record<string, unknown>; replayed: boolean }> {
  const scope = `POST:/api/orders:${user.id}`;
  const requestHash = hashPayload(input);

  return withTransaction(async (client) => {
    if (idempotencyKey) {
      const existing = await client.query<{
        request_hash: string;
        response_status: number;
        response_body: Record<string, unknown>;
      }>(
        `SELECT request_hash, response_status, response_body
         FROM idempotency_records
         WHERE scope = $1 AND idempotency_key = $2
         FOR UPDATE`,
        [scope, idempotencyKey]
      );

      if (existing.rows[0]) {
        if (existing.rows[0].request_hash !== requestHash) {
          throw new AppError(
            409,
            'IDEMPOTENCY_KEY_CONFLICT',
            'Idempotency-Key was already used with a different request payload'
          );
        }
        return {
          statusCode: existing.rows[0].response_status,
          body: existing.rows[0].response_body,
          replayed: true
        };
      }
    }

    const restRes = await client.query<{
      id: string;
      name: string;
      avg_prep_minutes: number;
      delivery_fee_cents: number;
      is_open: boolean;
    }>(
      'SELECT id, name, avg_prep_minutes, COALESCE(delivery_fee_cents, 4000) AS delivery_fee_cents, is_open FROM restaurants WHERE id = $1',
      [input.restaurantId]
    );
    const restaurant = restRes.rows[0];
    if (!restaurant) {
      throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    }
    if (!restaurant.is_open) {
      throw new AppError(409, 'RESTAURANT_CLOSED', 'Restaurant is currently closed');
    }

    const resolvedItems: Array<{
      menuItemId: string | null;
      name: string;
      quantity: number;
      unitPriceCents: number;
      customizations: SelectedCustomization[];
    }> = [];

    for (const item of input.items) {
      if (item.menuItemId) {
        const menuRes = await client.query<{
          id: string;
          name: string;
          price_cents: number;
          is_available: boolean;
          customizations: Array<{
            group: string;
            options: Array<{ label?: string; name?: string; priceDeltaCents?: number }>;
          }>;
        }>(
          'SELECT id, name, price_cents, is_available, customizations FROM menu_items WHERE id = $1 AND restaurant_id = $2',
          [item.menuItemId, restaurant.id]
        );
        const menuItem = menuRes.rows[0];
        if (!menuItem) {
          throw new AppError(404, 'MENU_ITEM_NOT_FOUND', `Menu item ${item.menuItemId} not found`);
        }
        if (!menuItem.is_available) {
          throw new AppError(409, 'MENU_ITEM_UNAVAILABLE', `${menuItem.name} is currently unavailable`);
        }

        let extraCents = 0;
        const verifiedCustomizations: SelectedCustomization[] = [];
        if (Array.isArray(item.customizations) && Array.isArray(menuItem.customizations)) {
          for (const sel of item.customizations) {
            const grp = menuItem.customizations.find((g) => g.group === sel.group);
            const opt = grp?.options?.find((o) => (o.label ?? o.name) === sel.option);
            if (opt) {
              const delta = Number(opt.priceDeltaCents ?? 0);
              extraCents += delta;
              verifiedCustomizations.push({
                group: sel.group,
                option: sel.option,
                priceDeltaCents: delta
              });
            }
          }
        }

        resolvedItems.push({
          menuItemId: menuItem.id,
          name: menuItem.name,
          quantity: item.quantity,
          unitPriceCents: menuItem.price_cents + extraCents,
          customizations: verifiedCustomizations
        });
      } else if (item.name && typeof item.unitPriceCents === 'number') {
        resolvedItems.push({
          menuItemId: null,
          name: item.name,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          customizations: item.customizations ?? []
        });
      } else {
        throw new AppError(
          400,
          'INVALID_ORDER_ITEM',
          'Each item must specify menuItemId or name + unitPriceCents'
        );
      }
    }

    const subtotalCents = resolvedItems.reduce(
      (sum, item) => sum + item.unitPriceCents * item.quantity,
      0
    );
    const deliveryFeeCents = restaurant.delivery_fee_cents;
    const totalCents = subtotalCents + deliveryFeeCents;
    const initialStatus: OrderStatus = 'PLACED';
    const etaMinutes = restaurant.avg_prep_minutes + 18;

    const orderRes = await client.query<Record<string, unknown>>(
      `INSERT INTO orders (
         customer_id, restaurant_id, status, payment_status,
         subtotal_cents, delivery_fee_cents, total_cents,
         delivery_address, delivery_lat, delivery_lng, notes,
         idempotency_key, estimated_prep_minutes, estimated_delivery_at
       )
       VALUES (
         $1, $2, $3, 'PENDING', $4, $5, $6, $7, $8, $9, $10, $11, $12,
         NOW() + ($13 || ' minutes')::interval
       )
       RETURNING *`,
      [
        user.id,
        restaurant.id,
        initialStatus,
        subtotalCents,
        deliveryFeeCents,
        totalCents,
        input.deliveryAddress,
        input.deliveryLat,
        input.deliveryLng,
        input.notes ?? null,
        idempotencyKey ?? null,
        restaurant.avg_prep_minutes,
        etaMinutes
      ]
    );
    const order = orderRes.rows[0];
    const orderId = String(order.id);

    for (const item of resolvedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, name, quantity, unit_price_cents, customizations)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
        [
          orderId,
          item.menuItemId,
          item.name,
          item.quantity,
          item.unitPriceCents,
          JSON.stringify(item.customizations)
        ]
      );
    }

    await client.query(
      `INSERT INTO order_events (order_id, event_type, from_status, to_status, actor_id, actor_role, metadata)
       VALUES ($1, 'ORDER_CREATED', NULL, $2, $3, $4, $5::jsonb)`,
      [orderId, initialStatus, user.id, user.role, JSON.stringify({ totalCents })]
    );

    await insertOutboxEvent(client, 'order', orderId, 'ORDER_CREATED', {
      orderId,
      orderNumber: order.order_number,
      status: initialStatus,
      restaurantId: restaurant.id
    });

    const responseBody = {
      success: true,
      id: orderId,
      status: order.status,
      total: Number(order.total_cents),
      order: {
        ...order,
        total: Number(order.total_cents),
        items: resolvedItems,
        restaurantName: restaurant.name
      }
    };

    if (idempotencyKey) {
      await client.query(
        `INSERT INTO idempotency_records (scope, idempotency_key, request_hash, response_status, response_body)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [scope, idempotencyKey, requestHash, 201, JSON.stringify(responseBody)]
      );
    }

    return {
      statusCode: 201,
      body: responseBody,
      replayed: false
    };
  });
}

async function assertOrderAccess(
  client: PoolClient,
  orderId: string,
  user: AuthUser
): Promise<{
  id: string;
  order_number: number;
  customer_id: string;
  restaurant_id: string;
  assigned_rider_id: string | null;
  status: OrderStatus;
  payment_status: string;
  restaurant_owner_id: string;
  delivery_fee_cents: number;
}> {
  const res = await client.query<{
    id: string;
    order_number: number;
    customer_id: string;
    restaurant_id: string;
    assigned_rider_id: string | null;
    status: OrderStatus;
    payment_status: string;
    restaurant_owner_id: string;
    delivery_fee_cents: number;
  }>(
    `SELECT o.id, o.order_number, o.customer_id, o.restaurant_id, o.assigned_rider_id,
            o.status, o.payment_status, r.owner_user_id AS restaurant_owner_id, o.delivery_fee_cents
     FROM orders o
     JOIN restaurants r ON r.id = o.restaurant_id
     WHERE o.id = $1
     FOR UPDATE OF o`,
    [orderId]
  );

  const order = res.rows[0];
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }

  if (user.role === 'ADMIN') return order;
  if (user.role === 'CUSTOMER' && order.customer_id === user.id) return order;
  if (user.role === 'RESTAURANT' && order.restaurant_owner_id === user.id) return order;
  if (user.role === 'RIDER' && user.riderId && order.assigned_rider_id === user.riderId) return order;

  throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this order');
}

export async function transitionOrderStatus(
  orderIdOrNumber: string,
  targetStatus: OrderStatus,
  user: AuthUser,
  reason?: string
): Promise<Record<string, unknown>> {
  const resolvedId = await resolveOrderUuid(orderIdOrNumber);
  if (!resolvedId) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }

  return withTransaction(async (client) => {
    const order = await assertOrderAccess(client, resolvedId, user);
    const currentStatus = order.status;

    if (currentStatus === targetStatus) {
      const currentRes = await client.query('SELECT * FROM orders WHERE id = $1', [order.id]);
      return currentRes.rows[0];
    }

    if (!ROLE_ALLOWED_TARGET_STATUSES[user.role].includes(targetStatus)) {
      throw new AppError(
        403,
        'ROLE_TRANSITION_FORBIDDEN',
        `Role ${user.role} cannot transition orders to ${targetStatus}`
      );
    }

    if (user.role === 'CUSTOMER' && targetStatus === 'CANCELLED') {
      if (!['PLACED', 'CREATED', 'PAYMENT_PENDING', 'CONFIRMED'].includes(currentStatus)) {
        throw new AppError(
          409,
          'CANCELLATION_NOT_ALLOWED',
          'Customers can only cancel orders before preparation starts'
        );
      }
    }

    const allowedNext = ORDER_TRANSITIONS[currentStatus] ?? [];
    if (!allowedNext.includes(targetStatus)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition order from ${currentStatus} to ${targetStatus}`
      );
    }

    if (
      ['ACCEPTED', 'PREPARING', 'READY', 'DISPATCHING'].includes(targetStatus) &&
      order.payment_status !== 'PAID' &&
      user.role !== 'ADMIN'
    ) {
      throw new AppError(409, 'PAYMENT_REQUIRED', 'Order payment must be completed before accepting or preparing');
    }

    const effectiveStatus: OrderStatus = targetStatus;

    const updatedRes = await client.query<Record<string, unknown>>(
      `UPDATE orders
       SET status = $2,
           confirmed_at = CASE WHEN $2 IN ('CONFIRMED', 'ACCEPTED') THEN COALESCE(confirmed_at, NOW()) ELSE confirmed_at END,
           preparing_at = CASE WHEN $2 IN ('ACCEPTED', 'PREPARING') THEN COALESCE(preparing_at, NOW()) ELSE preparing_at END,
           ready_at = CASE WHEN $2 IN ('READY', 'DISPATCHING') THEN COALESCE(ready_at, NOW()) ELSE ready_at END,
           picked_up_at = CASE WHEN $2 = 'PICKED_UP' THEN COALESCE(picked_up_at, NOW()) ELSE picked_up_at END,
           delivered_at = CASE WHEN $2 = 'DELIVERED' THEN COALESCE(delivered_at, NOW()) ELSE delivered_at END,
           cancelled_at = CASE WHEN $2 = 'CANCELLED' THEN COALESCE(cancelled_at, NOW()) ELSE cancelled_at END,
           cancellation_reason = CASE WHEN $2 = 'CANCELLED' THEN COALESCE($3, cancellation_reason) ELSE cancellation_reason END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [order.id, effectiveStatus, reason ?? null]
    );

    if (
      order.assigned_rider_id &&
      (effectiveStatus === 'DELIVERED' || effectiveStatus === 'CANCELLED')
    ) {
      await client.query(
        `UPDATE riders
         SET active_order_count = GREATEST(0, active_order_count - 1),
             total_deliveries = CASE WHEN $2 = 'DELIVERED' THEN total_deliveries + 1 ELSE total_deliveries END,
             earnings_today_cents = CASE WHEN $2 = 'DELIVERED' THEN earnings_today_cents + $3 ELSE earnings_today_cents END,
             status = CASE WHEN status = 'BUSY' AND active_order_count - 1 < capacity THEN 'ONLINE' ELSE status END,
             updated_at = NOW()
         WHERE id = $1`,
        [order.assigned_rider_id, effectiveStatus, order.delivery_fee_cents]
      );
    }

    if (effectiveStatus === 'CANCELLED') {
      await client.query(
        `UPDATE dispatch_offers
         SET status = 'CANCELLED', responded_at = NOW()
         WHERE order_id = $1 AND status = 'PENDING'`,
        [order.id]
      );
    }

    await client.query(
      `INSERT INTO order_events (order_id, event_type, from_status, to_status, actor_id, actor_role, metadata)
       VALUES ($1, 'STATUS_CHANGED', $2, $3, $4, $5, $6::jsonb)`,
      [
        order.id,
        currentStatus,
        effectiveStatus,
        user.id,
        user.role,
        JSON.stringify({ requestedStatus: targetStatus, reason: reason ?? null })
      ]
    );

    await insertOutboxEvent(client, 'order', order.id, 'ORDER_STATUS_CHANGED', {
      orderId: order.id,
      orderNumber: order.order_number,
      fromStatus: currentStatus,
      toStatus: effectiveStatus
    });

    if (['READY', 'DISPATCHING'].includes(effectiveStatus) && !order.assigned_rider_id) {
      await insertOutboxEvent(client, 'order', order.id, 'DISPATCH_REQUESTED', {
        orderId: order.id,
        orderNumber: order.order_number,
        restaurantId: order.restaurant_id,
        attempt: 1
      });
    }

    return updatedRes.rows[0];
  });
}

export async function getOrderDetailsAuthorized(
  orderIdOrNumber: string,
  user: AuthUser
): Promise<Record<string, unknown>> {
  const resolvedId = await resolveOrderUuid(orderIdOrNumber);
  if (!resolvedId) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }

  const orderRes = await query<Record<string, unknown>>(
    `SELECT o.*,
            r.name AS restaurant_name, r.address AS restaurant_address,
            r.lat AS restaurant_lat, r.lng AS restaurant_lng, r.owner_user_id AS restaurant_owner_id,
            cu.name AS customer_name, cu.phone AS customer_phone,
            rd.id AS rider_id, ru.name AS rider_name, ru.phone AS rider_phone,
            rd.vehicle_type AS rider_vehicle_type, rd.rating AS rider_rating,
            rd.last_lat AS rider_lat, rd.last_lng AS rider_lng,
            rd.last_location_at AS rider_last_location_at, rd.status AS rider_status,
            rd.location_source AS rider_location_source
     FROM orders o
     JOIN restaurants r ON r.id = o.restaurant_id
     JOIN users cu ON cu.id = o.customer_id
     LEFT JOIN riders rd ON rd.id = o.assigned_rider_id
     LEFT JOIN users ru ON ru.id = rd.user_id
     WHERE o.id = $1`,
    [resolvedId]
  );

  const row = orderRes.rows[0];
  if (!row) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }

  const allowed =
    user.role === 'ADMIN' ||
    (user.role === 'CUSTOMER' && row.customer_id === user.id) ||
    (user.role === 'RESTAURANT' && row.restaurant_owner_id === user.id) ||
    (user.role === 'RIDER' && user.riderId && row.assigned_rider_id === user.riderId);

  if (!allowed) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view this order');
  }

  const [itemsRes, eventsRes, offersRes] = await Promise.all([
    query('SELECT * FROM order_items WHERE order_id = $1', [resolvedId]),
    query('SELECT * FROM order_events WHERE order_id = $1 ORDER BY created_at ASC', [resolvedId]),
    query(
      `SELECT d.*, u.name AS rider_name
       FROM dispatch_offers d
       JOIN riders rd ON rd.id = d.rider_id
       JOIN users u ON u.id = rd.user_id
       WHERE d.order_id = $1
       ORDER BY d.offered_at DESC`,
      [resolvedId]
    )
  ]);

  return {
    ...row,
    items: itemsRes.rows,
    timeline: eventsRes.rows,
    dispatchOffers: offersRes.rows
  };
}
