import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runMigrations } from '../db/migrate.js';
import { pool, query, withTransaction } from '../db/pool.js';
import { redis, redisPub, redisSub, RIDER_GEO_KEY } from '../db/redis.js';
import {
  acceptOfferAtomic,
  dispatchOrder,
  rejectOfferAndReassign,
  sweepExpiredOffers
} from '../services/dispatch.service.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

type FailureCategory =
  | 'NO_ELIGIBLE_RIDER'
  | 'RIDER_CAPACITY_EXHAUSTED'
  | 'OFFER_TIMEOUT'
  | 'REASSIGNMENT_EXHAUSTED'
  | 'QUEUE_OR_WORKER_ERROR'
  | 'DB_REDIS_CONCURRENCY_ERROR'
  | 'MEASUREMENT_OR_UNKNOWN_ERROR';

interface FailureRecord {
  orderId: string;
  category: FailureCategory;
  detail: string;
}

const MAX_REASSIGNMENT_ATTEMPTS = 5;

function classifyError(err: unknown): { category: FailureCategory; detail: string } {
  if (err instanceof AppError) {
    if (err.code === 'RIDER_CAPACITY_EXCEEDED' || err.code === 'RIDER_OFFLINE') {
      return { category: 'RIDER_CAPACITY_EXHAUSTED', detail: `${err.code}: ${err.message}` };
    }
    if (err.code === 'OFFER_EXPIRED') {
      return { category: 'OFFER_TIMEOUT', detail: `${err.code}: ${err.message}` };
    }
    return { category: 'DB_REDIS_CONCURRENCY_ERROR', detail: `${err.code}: ${err.message}` };
  }
  const msg = err instanceof Error ? err.message : String(err);
  return { category: 'DB_REDIS_CONCURRENCY_ERROR', detail: msg };
}

async function runLoadSimulation(): Promise<void> {
  const startMs = Date.now();
  await runMigrations();

  const runTag = crypto.randomUUID().slice(0, 8);
  const passwordHash = await bcrypt.hash('SimPass123!', 6);
  const riderIds: string[] = [];
  const restaurantIds: string[] = [];
  let customerId = '';
  let totalFleetCapacity = 0;

  await withTransaction(async (client) => {
    const custRes = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, 'Sim Customer', 'CUSTOMER') RETURNING id`,
      [`sim-cust-${runTag}@tomatolive.sim`, passwordHash]
    );
    customerId = custRes.rows[0].id;

    for (let i = 0; i < 5; i++) {
      const ownerRes = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, name, role)
         VALUES ($1, $2, $3, 'RESTAURANT') RETURNING id`,
        [`sim-rest-${runTag}-${i}@tomatolive.sim`, passwordHash, `Sim Owner ${i}`]
      );
      const restRes = await client.query<{ id: string }>(
        `INSERT INTO restaurants (owner_user_id, name, address, lat, lng, is_simulated, is_public_catalog)
         VALUES ($1, $2, 'Sim District', $3, $4, TRUE, FALSE) RETURNING id`,
        [ownerRes.rows[0].id, `Sim Kitchen ${i}`, 17.41 + i * 0.008, 78.42 + i * 0.008]
      );
      restaurantIds.push(restRes.rows[0].id);
    }

    for (let i = 0; i < 100; i++) {
      const uRes = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, name, role)
         VALUES ($1, $2, $3, 'RIDER') RETURNING id`,
        [`sim-rider-${runTag}-${i}@tomatolive.sim`, passwordHash, `Sim Rider ${i}`]
      );
      const lat = 17.4 + (i % 10) * 0.005;
      const lng = 78.41 + Math.floor(i / 10) * 0.005;
      const capacity = 3 + (i % 3);
      totalFleetCapacity += capacity;
      const rRes = await client.query<{ id: string }>(
        `INSERT INTO riders (
           user_id, status, capacity, rating, last_lat, last_lng,
           last_location_at, location_source, is_simulated
         )
         VALUES ($1, 'ONLINE', $2, $3, $4, $5, NOW(), 'SIMULATED_LOAD', TRUE)
         RETURNING id`,
        [uRes.rows[0].id, capacity, 4.3 + (i % 7) * 0.1, lat, lng]
      );
      riderIds.push(rRes.rows[0].id);
    }
  });

  for (let i = 0; i < riderIds.length; i++) {
    const lat = 17.4 + (i % 10) * 0.005;
    const lng = 78.41 + Math.floor(i / 10) * 0.005;
    await redis.geoadd(RIDER_GEO_KEY, lng, lat, riderIds[i]).catch(() => {});
  }

  const orderIds: string[] = [];
  for (let i = 0; i < 300; i++) {
    const restId = restaurantIds[i % restaurantIds.length];
    const { rows } = await query<{ id: string }>(
      `INSERT INTO orders (
         customer_id, restaurant_id, status, payment_status,
         subtotal_cents, delivery_fee_cents, total_cents,
         delivery_address, delivery_lat, delivery_lng, ready_at, is_simulated
       )
       VALUES ($1, $2, 'READY', 'PAID', 30000, 4000, 34000, 'Sim Drop', 17.43, 78.44, NOW(), TRUE)
       RETURNING id`,
      [customerId, restId]
    );
    orderIds.push(rows[0].id);
  }

  let assignedCount = 0;
  let rejectionReassignCount = 0;
  let timeoutReassignCount = 0;
  const failures: FailureRecord[] = [];

  for (let offset = 0; offset < orderIds.length; offset += 20) {
    const batch = orderIds.slice(offset, offset + 20);
    await Promise.all(
      batch.map(async (orderId, idx) => {
        const globalIdx = offset + idx;
        let lastFailure: { category: FailureCategory; detail: string } | null = null;
        let simulatedRejectionDone = false;
        let simulatedTimeoutDone = false;

        for (let attempt = 1; attempt <= MAX_REASSIGNMENT_ATTEMPTS; attempt++) {
          try {
            const offer = await dispatchOrder(orderId, attempt);
            if (!offer.offered || !offer.offerId || !offer.riderId) {
              const cat: FailureCategory =
                attempt > 1
                  ? 'REASSIGNMENT_EXHAUSTED'
                  : offer.failureCategory ?? 'NO_ELIGIBLE_RIDER';
              lastFailure = { category: cat, detail: offer.reason };
              continue;
            }

            if (!simulatedRejectionDone && attempt === 1 && globalIdx % 7 === 0) {
              simulatedRejectionDone = true;
              await rejectOfferAndReassign(offer.riderId, offer.offerId, 'SIM_REJECT');
              rejectionReassignCount++;
              continue;
            }

            if (!simulatedTimeoutDone && attempt === 1 && globalIdx % 20 === 3) {
              simulatedTimeoutDone = true;
              await query(
                `UPDATE dispatch_offers SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`,
                [offer.offerId]
              );
              try {
                await acceptOfferAtomic(offer.riderId, offer.offerId);
              } catch (err) {
                if (err instanceof AppError && err.code === 'OFFER_EXPIRED') {
                  timeoutReassignCount++;
                  await sweepExpiredOffers();
                  continue;
                }
                throw err;
              }
            }

            await acceptOfferAtomic(offer.riderId, offer.offerId);
            assignedCount++;
            return;
          } catch (err) {
            lastFailure = classifyError(err);
          }
        }

        failures.push({
          orderId,
          category: lastFailure?.category ?? 'REASSIGNMENT_EXHAUSTED',
          detail: lastFailure?.detail ?? 'Exceeded maximum reassignment attempts'
        });
      })
    );
  }

  const [doubleAssignCheck, capacityOverflowCheck, pendingCheck, unassignedCheck, freeRidersCheck] =
    await Promise.all([
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM (
           SELECT order_id FROM dispatch_offers
           WHERE order_id = ANY($1::uuid[]) AND status = 'ACCEPTED'
           GROUP BY order_id HAVING COUNT(*) > 1
         ) dup`,
        [orderIds]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM riders
         WHERE id = ANY($1::uuid[]) AND active_order_count > capacity`,
        [riderIds]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM dispatch_offers
         WHERE order_id = ANY($1::uuid[]) AND status = 'PENDING'`,
        [orderIds]
      ),
      query<{ id: string }>(
        `SELECT id FROM orders
         WHERE id = ANY($1::uuid[]) AND assigned_rider_id IS NULL`,
        [orderIds]
      ),
      query<{ remaining_slots: string }>(
        `SELECT COALESCE(SUM(capacity - active_order_count), 0)::text AS remaining_slots
         FROM riders
         WHERE id = ANY($1::uuid[]) AND status = 'ONLINE' AND active_order_count < capacity`,
        [riderIds]
      )
    ]);

  const failuresByCategory: Record<FailureCategory, number> = {
    NO_ELIGIBLE_RIDER: 0,
    RIDER_CAPACITY_EXHAUSTED: 0,
    OFFER_TIMEOUT: 0,
    REASSIGNMENT_EXHAUSTED: 0,
    QUEUE_OR_WORKER_ERROR: 0,
    DB_REDIS_CONCURRENCY_ERROR: 0,
    MEASUREMENT_OR_UNKNOWN_ERROR: 0
  };
  const representativeOrderIdsByCategory: Partial<Record<FailureCategory, string[]>> = {};

  for (const f of failures) {
    failuresByCategory[f.category] += 1;
    const list = representativeOrderIdsByCategory[f.category] ?? [];
    if (list.length < 5) {
      list.push(f.orderId);
      representativeOrderIdsByCategory[f.category] = list;
    }
  }

  const durationMs = Date.now() - startMs;
  const summary = {
    runTag,
    ordersSimulated: orderIds.length,
    ridersSimulated: riderIds.length,
    totalFleetCapacity,
    assignedCount,
    rejectionReassignCount,
    timeoutReassignCount,
    failureCount: failures.length,
    failuresByCategory,
    representativeOrderIdsByCategory,
    dbAudit: {
      doubleAssignments: Number(doubleAssignCheck.rows[0].count),
      capacityOverflows: Number(capacityOverflowCheck.rows[0].count),
      stragglingPendingOffers: Number(pendingCheck.rows[0].count),
      unassignedOrdersInDb: unassignedCheck.rows.length,
      remainingFleetSlots: Number(freeRidersCheck.rows[0].remaining_slots)
    },
    durationMs
  };

  console.log('=== Tomato Live 300-Order / 100-Rider Simulation Results ===');
  console.log(JSON.stringify(summary, null, 2));

  if (summary.dbAudit.doubleAssignments > 0 || summary.dbAudit.capacityOverflows > 0) {
    throw new Error('Concurrency invariant violation detected!');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runLoadSimulation()
    .then(async () => {
      await Promise.allSettled([redis.quit(), redisPub.quit(), redisSub.quit(), pool.end()]);
    })
    .catch((err) => {
      logger.error({ err }, 'Load simulation failed');
      process.exit(1);
    });
}
