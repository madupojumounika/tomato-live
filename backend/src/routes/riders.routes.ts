import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query, withTransaction } from '../db/pool.js';
import {
  OPS_EVENTS_CHANNEL,
  ORDER_EVENTS_CHANNEL_PREFIX,
  redis,
  redisPub,
  RIDER_GEO_KEY,
  RIDER_HEARTBEAT_PREFIX
} from '../db/redis.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  acceptOfferAtomic,
  rejectOfferAndReassign
} from '../services/dispatch.service.js';
import { AppError, paramStr } from '../utils/errors.js';

export const ridersRouter = Router();

const locationSchema = z
  .object({
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    heading: z.number().min(0).max(360).optional(),
    speedKmh: z.number().min(0).max(200).optional(),
    accuracyM: z.number().min(0).max(5000).optional(),
    source: z.enum(['REAL', 'GPS', 'SIMULATED', 'EVAL']).default('REAL')
  })
  .transform((d) => ({
    lat: d.lat ?? d.latitude ?? 17.4126,
    lng: d.lng ?? d.longitude ?? 78.4482,
    heading: d.heading,
    speedKmh: d.speedKmh,
    accuracyM: d.accuracyM,
    source: d.source
  }));

const statusSchema = z.object({
  status: z.enum(['ONLINE', 'OFFLINE', 'BUSY'])
});

function assertRiderAccess(reqUser: Express.Request['user'], targetRiderId: string): void {
  if (!reqUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  if (reqUser.role === 'ADMIN') return;
  if (reqUser.role === 'RIDER' && reqUser.riderId === targetRiderId) return;
  throw new AppError(403, 'FORBIDDEN', 'You can only manage your own rider profile');
}

ridersRouter.get('/', authenticate, requireRole('ADMIN', 'RESTAURANT'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT rd.*, u.name, u.email, u.phone,
              COALESCE(EXTRACT(EPOCH FROM (NOW() - rd.last_location_at)), 99999)::int AS location_age_seconds,
              (rd.last_location_at IS NOT NULL AND rd.last_location_at >= NOW() - make_interval(secs => $1)) AS is_location_fresh
       FROM riders rd
       JOIN users u ON u.id = rd.user_id
       ORDER BY rd.status ASC, rd.active_order_count DESC, u.name ASC`,
      [env.RIDER_STALE_LOCATION_SECONDS]
    );
    res.json({ success: true, riders: rows });
  } catch (err) {
    next(err);
  }
});

ridersRouter.get('/:id', authenticate, async (req, res, next) => {
  try {
    const riderId = paramStr(req.params.id);
    assertRiderAccess(req.user, riderId);
    const { rows } = await query(
      `SELECT rd.*, u.name, u.email, u.phone,
              COALESCE(EXTRACT(EPOCH FROM (NOW() - rd.last_location_at)), 99999)::int AS location_age_seconds
       FROM riders rd
       JOIN users u ON u.id = rd.user_id
       WHERE rd.id = $1`,
      [riderId]
    );
    if (!rows[0]) throw new AppError(404, 'RIDER_NOT_FOUND', 'Rider not found');
    res.json({ success: true, rider: rows[0] });
  } catch (err) {
    next(err);
  }
});

ridersRouter.patch('/:id/status', authenticate, async (req, res, next) => {
  try {
    const riderId = paramStr(req.params.id);
    assertRiderAccess(req.user, riderId);
    const body = statusSchema.parse(req.body);

    const { rows } = await query<Record<string, unknown>>(
      `UPDATE riders
       SET status = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [riderId, body.status]
    );
    const rider = rows[0];
    if (!rider) throw new AppError(404, 'RIDER_NOT_FOUND', 'Rider not found');

    try {
      if (body.status === 'OFFLINE') {
        await redis.zrem(RIDER_GEO_KEY, riderId);
        await redis.del(`${RIDER_HEARTBEAT_PREFIX}${riderId}`);
      } else if (rider.last_lat !== null && rider.last_lng !== null) {
        await redis.geoadd(
          RIDER_GEO_KEY,
          Number(rider.last_lng),
          Number(rider.last_lat),
          riderId
        );
        await redis.set(
          `${RIDER_HEARTBEAT_PREFIX}${riderId}`,
          new Date().toISOString(),
          'EX',
          60
        );
      }
    } catch {
      // Redis best-effort
    }

    res.json({ success: true, rider });
  } catch (err) {
    next(err);
  }
});

ridersRouter.post('/:id/location', authenticate, async (req, res, next) => {
  try {
    const riderId = paramStr(req.params.id);
    assertRiderAccess(req.user, riderId);
    const body = locationSchema.parse(req.body);

    const existingRes = await query<{
      id: string;
      user_id: string;
      status: string;
      capacity: number;
      active_order_count: number;
      last_lat: number | null;
      last_lng: number | null;
      last_location_at: string | null;
      location_source: string;
    }>(
      `SELECT id, user_id, status, capacity, active_order_count, last_lat, last_lng, last_location_at, location_source
       FROM riders WHERE id = $1`,
      [riderId]
    );
    const current = existingRes.rows[0];
    if (!current) {
      throw new AppError(404, 'RIDER_NOT_FOUND', 'Rider not found');
    }

    const movedSignificantly =
      current.last_lat === null ||
      current.last_lng === null ||
      Math.abs(Number(current.last_lat) - body.lat) >= 0.0002 ||
      Math.abs(Number(current.last_lng) - body.lng) >= 0.0002;

    let shouldSyncDb = current.status === 'OFFLINE' || movedSignificantly;
    let shouldInsertHistory = false;
    try {
      if (!shouldSyncDb) {
        const dbToken = await redis.set(`rider:db_sync:${riderId}`, '1', 'EX', 15, 'NX');
        shouldSyncDb = dbToken === 'OK';
      } else {
        await redis.set(`rider:db_sync:${riderId}`, '1', 'EX', 15);
      }
      const histToken = await redis.set(`rider:loc_hist:${riderId}`, '1', 'EX', 30, 'NX');
      shouldInsertHistory = histToken === 'OK';
    } catch {
      shouldSyncDb = true;
    }

    let riderRow: Record<string, unknown> = {
      ...current,
      last_lat: body.lat,
      last_lng: body.lng,
      last_location_at: new Date().toISOString(),
      location_source: body.source
    };

    if (shouldSyncDb || shouldInsertHistory) {
      await withTransaction(async (client) => {
        if (shouldInsertHistory) {
          await client.query(
            `INSERT INTO rider_locations (rider_id, lat, lng, heading, speed_kmh, accuracy_m, source)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              riderId,
              body.lat,
              body.lng,
              body.heading ?? null,
              body.speedKmh ?? null,
              body.accuracyM ?? null,
              body.source
            ]
          );
        }

        if (shouldSyncDb) {
          const updatedRes = await client.query<Record<string, unknown>>(
            `UPDATE riders
             SET last_lat = $2,
                 last_lng = $3,
                 last_location_at = NOW(),
                 location_source = $4,
                 status = CASE WHEN status = 'OFFLINE' THEN 'ONLINE' ELSE status END,
                 updated_at = NOW()
             WHERE id = $1
             RETURNING *`,
            [riderId, body.lat, body.lng, body.source]
          );
          riderRow = updatedRes.rows[0];
        }
      });
    }

    const activeOrdersRes = await query<{ id: string; order_number: number }>(
      `SELECT id, order_number FROM orders
       WHERE assigned_rider_id = $1
         AND status IN ('RIDER_ASSIGNED', 'PICKED_UP', 'ON_THE_WAY')`,
      [riderId]
    );

    const result = {
      rider: riderRow,
      activeOrders: activeOrdersRes.rows
    };

    try {
      await redis.geoadd(RIDER_GEO_KEY, body.lng, body.lat, riderId);
      await redis.set(
        `${RIDER_HEARTBEAT_PREFIX}${riderId}`,
        new Date().toISOString(),
        'EX',
        env.RIDER_STALE_LOCATION_SECONDS * 2
      );

      const locationEvent = {
        eventType: 'RIDER_LOCATION_UPDATED',
        riderId,
        lat: body.lat,
        lng: body.lng,
        heading: body.heading ?? null,
        speedKmh: body.speedKmh ?? null,
        source: body.source,
        timestamp: new Date().toISOString()
      };

      await redisPub.publish(OPS_EVENTS_CHANNEL, JSON.stringify(locationEvent));
      for (const o of result.activeOrders) {
        await redisPub.publish(
          `${ORDER_EVENTS_CHANNEL_PREFIX}${o.id}`,
          JSON.stringify({ ...locationEvent, orderId: o.id, orderNumber: o.order_number })
        );
      }
    } catch {
      // Redis best-effort
    }

    res.json({
      success: true,
      rider: result.rider,
      activeOrdersNotified: result.activeOrders.length,
      dbSynced: shouldSyncDb,
      historyLogged: shouldInsertHistory
    });
  } catch (err) {
    next(err);
  }
});

ridersRouter.get('/:id/offers', authenticate, async (req, res, next) => {
  try {
    const riderId = paramStr(req.params.id);
    assertRiderAccess(req.user, riderId);

    await query(
      `UPDATE dispatch_offers
       SET status = 'EXPIRED', responded_at = NOW()
       WHERE rider_id = $1 AND status = 'PENDING' AND expires_at <= NOW()`,
      [riderId]
    );

    const { rows } = await query(
      `SELECT d.*,
              o.order_number, o.status AS order_status, o.total_cents, o.delivery_fee_cents,
              o.delivery_address, o.delivery_lat, o.delivery_lng,
              r.name AS restaurant_name, r.address AS restaurant_address,
              r.lat AS restaurant_lat, r.lng AS restaurant_lng,
              GREATEST(0, EXTRACT(EPOCH FROM (d.expires_at - NOW())))::int AS remaining_seconds
       FROM dispatch_offers d
       JOIN orders o ON o.id = d.order_id
       JOIN restaurants r ON r.id = o.restaurant_id
       WHERE d.rider_id = $1
       ORDER BY d.offered_at DESC
       LIMIT 30`,
      [riderId]
    );

    const pending = rows
      .filter((r) => r.status === 'PENDING')
      .map((r) => ({
        offer_id: r.id,
        order_id: r.order_id,
        ...r
      }));

    res.json({
      success: true,
      offers: pending,
      pendingOffers: pending,
      allOffers: rows
    });
  } catch (err) {
    next(err);
  }
});

ridersRouter.post('/:id/offers/:offerId/accept', authenticate, async (req, res, next) => {
  try {
    const riderId = paramStr(req.params.id);
    const offerId = paramStr(req.params.offerId);
    assertRiderAccess(req.user, riderId);
    const result = await acceptOfferAtomic(riderId, offerId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

ridersRouter.post('/:id/offers/:offerId/reject', authenticate, async (req, res, next) => {
  try {
    const riderId = paramStr(req.params.id);
    const offerId = paramStr(req.params.offerId);
    assertRiderAccess(req.user, riderId);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : 'RIDER_REJECTED';
    const offer = await rejectOfferAndReassign(riderId, offerId, reason);
    res.json({ success: true, offer });
  } catch (err) {
    next(err);
  }
});
