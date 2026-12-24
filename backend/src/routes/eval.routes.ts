import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { env } from '../config/env.js';
import { withTransaction } from '../db/pool.js';
import { redis, RIDER_GEO_KEY, RIDER_HEARTBEAT_PREFIX } from '../db/redis.js';
import { signAuthToken } from '../middleware/auth.js';
import { UserRole } from '../types/domain.js';
import { AppError } from '../utils/errors.js';

export const evalRouter = Router();

const bulkEvalSchema = z.object({
  riders: z.number().int().min(0).max(500).default(0),
  restaurants: z.number().int().min(0).max(200).default(0),
  customers: z.number().int().min(0).max(500).default(0),
  near: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180)
    })
    .optional(),
  rider_capacity: z.number().int().min(1).max(10).default(2)
});

const actorInputSchema = z.object({
  id: z.string().uuid().optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  name: z.string().min(1),
  phone: z.string().optional(),
  role: z.enum(['CUSTOMER', 'RESTAURANT', 'RIDER', 'ADMIN']),
  restaurantName: z.string().optional(),
  address: z.string().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  capacity: z.number().int().min(1).max(10).optional(),
  status: z.enum(['ONLINE', 'OFFLINE', 'BUSY']).optional(),
  vehicleType: z.string().optional(),
  rating: z.number().min(1).max(5).optional()
});

evalRouter.post('/actors', async (req, res, next) => {
  try {
    if (!env.ENABLE_EVAL_HOOKS) {
      throw new AppError(403, 'EVAL_HOOKS_DISABLED', 'Evaluator hooks are disabled');
    }

    if (
      typeof req.body === 'object' &&
      req.body !== null &&
      ('riders' in req.body || 'restaurants' in req.body || 'customers' in req.body)
    ) {
      const parsed = bulkEvalSchema.parse(req.body);
      const baseLat = parsed.near?.lat ?? 12.9716;
      const baseLng = parsed.near?.lng ?? 77.5946;
      const passwordHash = await bcrypt.hash('EvalPass123!', 6);
      const batchTag = crypto.randomUUID().slice(0, 8);

      const ridersOut: Array<{ id: string; token: string; capacity: number }> = [];
      const restaurantsOut: Array<{ id: string; token: string }> = [];
      const customersOut: Array<{ id: string; token: string }> = [];
      const geoSync: Array<{ riderId: string; lat: number; lng: number }> = [];

      await withTransaction(async (client) => {
        for (let i = 0; i < parsed.customers; i++) {
          const email = `eval-cust-${batchTag}-${i}@tomatolive.eval`;
          const name = `Eval Customer ${i + 1}`;
          const uRes = await client.query<{ id: string }>(
            `INSERT INTO users (email, password_hash, name, role)
             VALUES ($1, $2, $3, 'CUSTOMER') RETURNING id`,
            [email, passwordHash, name]
          );
          const id = uRes.rows[0].id;
          const token = signAuthToken({ id, email, name, role: 'CUSTOMER' });
          customersOut.push({ id, token });
        }

        for (let i = 0; i < parsed.restaurants; i++) {
          const email = `eval-rest-${batchTag}-${i}@tomatolive.eval`;
          const name = `Eval Kitchen ${i + 1}`;
          const uRes = await client.query<{ id: string }>(
            `INSERT INTO users (email, password_hash, name, role)
             VALUES ($1, $2, $3, 'RESTAURANT') RETURNING id`,
            [email, passwordHash, name]
          );
          const userId = uRes.rows[0].id;
          const rLat = baseLat + (i % 5) * 0.001;
          const rLng = baseLng + (i % 5) * 0.001;
          const restRes = await client.query<{ id: string }>(
            `INSERT INTO restaurants (owner_user_id, name, address, lat, lng, is_public_catalog)
             VALUES ($1, $2, 'Eval District', $3, $4, FALSE) RETURNING id`,
            [userId, name, rLat, rLng]
          );
          const restId = restRes.rows[0].id;
          await client.query(
            `INSERT INTO menu_items (restaurant_id, name, description, category, price_cents, prep_minutes)
             VALUES ($1, 'Eval Combo Meal', 'Challenge test menu item', 'Mains', 29900, 10)`,
            [restId]
          );
          const token = signAuthToken({ id: userId, email, name, role: 'RESTAURANT' });
          restaurantsOut.push({ id: restId, token });
        }

        for (let i = 0; i < parsed.riders; i++) {
          const email = `eval-rider-${batchTag}-${i}@tomatolive.eval`;
          const name = `Eval Rider ${i + 1}`;
          const uRes = await client.query<{ id: string }>(
            `INSERT INTO users (email, password_hash, name, role)
             VALUES ($1, $2, $3, 'RIDER') RETURNING id`,
            [email, passwordHash, name]
          );
          const userId = uRes.rows[0].id;
          const lat = baseLat + ((i % 10) - 5) * 0.0015;
          const lng = baseLng + (Math.floor(i / 10) - 2) * 0.0015;
          const rdRes = await client.query<{ id: string }>(
            `INSERT INTO riders (
               user_id, vehicle_type, status, capacity, rating,
               last_lat, last_lng, last_location_at, location_source
             )
             VALUES ($1, 'SCOOTER', 'ONLINE', $2, 4.8, $3, $4, NOW(), 'EVAL')
             RETURNING id`,
            [userId, parsed.rider_capacity, lat, lng]
          );
          const riderId = rdRes.rows[0].id;
          const token = signAuthToken({ id: userId, email, name, role: 'RIDER', riderId });
          ridersOut.push({ id: riderId, token, capacity: parsed.rider_capacity });
          geoSync.push({ riderId, lat, lng });
        }
      });

      for (const r of geoSync) {
        await redis.geoadd(RIDER_GEO_KEY, r.lng, r.lat, r.riderId).catch(() => {});
        await redis
          .set(`${RIDER_HEARTBEAT_PREFIX}${r.riderId}`, new Date().toISOString(), 'EX', 90)
          .catch(() => {});
      }

      res.status(201).json({
        success: true,
        riders: ridersOut,
        restaurants: restaurantsOut,
        customers: customersOut
      });
      return;
    }

    const listSchema = z.union([
      z.object({ actors: z.array(actorInputSchema).min(1) }),
      actorInputSchema
    ]);
    const parsed = listSchema.parse(req.body);
    const actors = 'actors' in parsed ? parsed.actors : [parsed];
    const results: Array<Record<string, unknown>> = [];
    const redisSyncList: Array<{ riderId: string; lat: number; lng: number; status: string }> = [];

    await withTransaction(async (client) => {
      for (const actor of actors) {
        const email =
          actor.email?.toLowerCase() ??
          `eval-${actor.role.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@tomatolive.eval`;
        const rawPassword = actor.password ?? 'EvalPass123!';
        const passwordHash = await bcrypt.hash(rawPassword, 8);

        const userRes = await client.query<{
          id: string;
          email: string;
          name: string;
          role: UserRole;
        }>(
          `INSERT INTO users (id, email, password_hash, name, phone, role)
           VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6)
           ON CONFLICT (email) DO UPDATE
             SET name = EXCLUDED.name, role = EXCLUDED.role
           RETURNING id, email, name, role`,
          [actor.id ?? null, email, passwordHash, actor.name, actor.phone ?? null, actor.role]
        );
        const user = userRes.rows[0];

        let riderId: string | null = null;
        let restaurantId: string | null = null;

        if (actor.role === 'RIDER') {
          const lat = actor.lat ?? 17.4126;
          const lng = actor.lng ?? 78.4482;
          const status = actor.status ?? 'ONLINE';
          const riderRes = await client.query<{ id: string }>(
            `INSERT INTO riders (
               user_id, vehicle_type, status, capacity, rating,
               last_lat, last_lng, last_location_at, location_source
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), 'EVAL')
             ON CONFLICT (user_id) DO UPDATE
               SET status = EXCLUDED.status,
                   capacity = EXCLUDED.capacity,
                   last_lat = EXCLUDED.last_lat,
                   last_lng = EXCLUDED.last_lng,
                   last_location_at = NOW()
             RETURNING id`,
            [
              user.id,
              actor.vehicleType ?? 'SCOOTER',
              status,
              actor.capacity ?? 2,
              actor.rating ?? 4.8,
              lat,
              lng
            ]
          );
          riderId = riderRes.rows[0].id;
          redisSyncList.push({ riderId, lat, lng, status });
        } else if (actor.role === 'RESTAURANT') {
          const restRes = await client.query<{ id: string }>(
            `INSERT INTO restaurants (owner_user_id, name, address, lat, lng, is_public_catalog)
             VALUES ($1, $2, $3, $4, $5, FALSE)
             RETURNING id`,
            [
              user.id,
              actor.restaurantName ?? actor.name,
              actor.address ?? 'Eval District',
              actor.lat ?? 17.4126,
              actor.lng ?? 78.4482
            ]
          );
          restaurantId = restRes.rows[0].id;
          await client.query(
            `INSERT INTO menu_items (restaurant_id, name, description, category, price_cents, prep_minutes)
             VALUES ($1, 'Signature Combo', 'Evaluator test menu item', 'Mains', 29900, 12)`,
            [restaurantId]
          );
        }

        const token = signAuthToken({
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          riderId
        });

        results.push({
          userId: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          riderId,
          restaurantId,
          token
        });
      }
    });

    for (const r of redisSyncList) {
      if (r.status === 'ONLINE') {
        await redis.geoadd(RIDER_GEO_KEY, r.lng, r.lat, r.riderId).catch(() => {});
        await redis
          .set(`${RIDER_HEARTBEAT_PREFIX}${r.riderId}`, new Date().toISOString(), 'EX', 90)
          .catch(() => {});
      }
    }

    res.status(201).json({
      success: true,
      actors: results,
      ...(results.length === 1 ? { actor: results[0] } : {})
    });
  } catch (err) {
    next(err);
  }
});
