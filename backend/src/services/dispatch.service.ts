import { env } from '../config/env.js';
import { query, withTransaction } from '../db/pool.js';
import { redis, RIDER_GEO_KEY } from '../db/redis.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { insertOutboxEvent } from './outbox.service.js';

export interface RankedRiderCandidate {
  riderId: string;
  riderName: string;
  distanceKm: number;
  activeOrderCount: number;
  capacity: number;
  rating: number;
  freshnessSeconds: number;
  score: number;
  reason: string;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function findRankedCandidates(
  restaurantLat: number,
  restaurantLng: number,
  orderId?: string
): Promise<RankedRiderCandidate[]> {
  const radiusKm = env.DISPATCH_SEARCH_RADIUS_KM;
  const staleSec = env.RIDER_STALE_LOCATION_SECONDS;

  const geoDistances = new Map<string, number>();
  try {
    const raw = (await redis.geosearch(
      RIDER_GEO_KEY,
      'FROMLONLAT',
      restaurantLng,
      restaurantLat,
      'BYRADIUS',
      radiusKm,
      'km',
      'WITHDIST',
      'ASC',
      'COUNT',
      Math.max(500, env.DISPATCH_MAX_CANDIDATES * 25)
    )) as Array<[string, string]>;

    for (const [memberId, distStr] of raw) {
      geoDistances.set(memberId, Number(distStr));
    }
  } catch (err) {
    logger.warn({ err }, 'Redis GEOSEARCH unavailable; falling back to PostgreSQL spatial query');
  }

  const excludedIdsRes = orderId
    ? await query<{ rider_id: string }>(
        `SELECT DISTINCT rider_id FROM dispatch_offers
         WHERE order_id = $1 AND status IN ('REJECTED', 'EXPIRED', 'PENDING', 'ACCEPTED')`,
        [orderId]
      )
    : { rows: [] };
  const excludedRiderIds = new Set(excludedIdsRes.rows.map((r) => r.rider_id));

  const geoIds = Array.from(geoDistances.keys());
  const candidatesRes = await query<{
    id: string;
    name: string;
    status: string;
    capacity: number;
    active_order_count: number;
    rating: string;
    last_lat: number | null;
    last_lng: number | null;
    freshness_seconds: number;
  }>(
    `SELECT rd.id, u.name, rd.status, rd.capacity, rd.active_order_count,
            rd.rating::text, rd.last_lat, rd.last_lng,
            COALESCE(EXTRACT(EPOCH FROM (NOW() - rd.last_location_at)), 99999)::double precision AS freshness_seconds
     FROM riders rd
     JOIN users u ON u.id = rd.user_id
     WHERE rd.status = 'ONLINE'
       AND rd.last_lat IS NOT NULL
       AND rd.last_lng IS NOT NULL
       AND rd.last_location_at >= NOW() - make_interval(secs => $1)
       AND (
         rd.active_order_count + COALESCE((
           SELECT COUNT(*)::int FROM dispatch_offers d
           WHERE d.rider_id = rd.id AND d.status = 'PENDING' AND d.expires_at > NOW()
         ), 0)
       ) < rd.capacity
       AND ($2::uuid[] IS NULL OR cardinality($2::uuid[]) = 0 OR rd.id = ANY($2::uuid[]))`,
    [staleSec, geoIds.length > 0 ? geoIds : null]
  );

  let rows = candidatesRes.rows;
  if (rows.length < env.DISPATCH_MAX_CANDIDATES && geoIds.length > 0) {
    const fallbackRes = await query<typeof candidatesRes.rows[number]>(
      `SELECT rd.id, u.name, rd.status, rd.capacity, rd.active_order_count,
              rd.rating::text, rd.last_lat, rd.last_lng,
              COALESCE(EXTRACT(EPOCH FROM (NOW() - rd.last_location_at)), 99999)::double precision AS freshness_seconds
       FROM riders rd
       JOIN users u ON u.id = rd.user_id
       WHERE rd.status = 'ONLINE'
         AND rd.last_lat IS NOT NULL
         AND rd.last_lng IS NOT NULL
         AND rd.last_location_at >= NOW() - make_interval(secs => $1)
         AND (
           rd.active_order_count + COALESCE((
             SELECT COUNT(*)::int FROM dispatch_offers d
             WHERE d.rider_id = rd.id AND d.status = 'PENDING' AND d.expires_at > NOW()
           ), 0)
         ) < rd.capacity`,
      [staleSec]
    );
    const seen = new Set(rows.map((r) => r.id));
    for (const r of fallbackRes.rows) {
      if (!seen.has(r.id)) rows.push(r);
    }
  }

  const ranked: RankedRiderCandidate[] = [];
  const surgeCheck = await query<{ waiting: number; online: number }>(
    `SELECT
       (SELECT COUNT(*)::int FROM orders WHERE status IN ('READY', 'DISPATCHING') AND assigned_rider_id IS NULL) AS waiting,
       (SELECT COUNT(*)::int FROM riders WHERE status = 'ONLINE' AND active_order_count < capacity) AS online`
  );
  const isSurge =
    (surgeCheck.rows[0]?.waiting ?? 0) > Math.max(1, surgeCheck.rows[0]?.online ?? 1);

  for (const r of rows) {
    if (excludedRiderIds.has(r.id)) continue;
    const distanceKm =
      geoDistances.get(r.id) ??
      haversineKm(restaurantLat, restaurantLng, r.last_lat!, r.last_lng!);

    if (distanceKm > (isSurge ? radiusKm * 1.5 : radiusKm)) continue;

    const ratingNum = Number(r.rating);
    const distanceScore = Math.max(0, 1 - distanceKm / radiusKm) * 55;
    const workloadScore = ((r.capacity - r.active_order_count) / r.capacity) * 25;
    const ratingScore = (ratingNum / 5) * 20;
    const batchBonus = r.active_order_count > 0 && r.active_order_count < r.capacity && isSurge ? 8 : 0;
    const score = Number((distanceScore + workloadScore + ratingScore + batchBonus).toFixed(2));
    const freshnessSec = Math.round(r.freshness_seconds);

    ranked.push({
      riderId: r.id,
      riderName: r.name,
      distanceKm: Number(distanceKm.toFixed(2)),
      activeOrderCount: r.active_order_count,
      capacity: r.capacity,
      rating: ratingNum,
      freshnessSeconds: freshnessSec,
      score,
      reason: `Ranked candidate (score ${score}${isSurge ? ', surge-aware' : ''}): ${distanceKm.toFixed(2)} km from restaurant, workload ${r.active_order_count}/${r.capacity}, ${ratingNum.toFixed(1)}★ rating, GPS fresh (${freshnessSec}s ago).`
    });
  }

  ranked.sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm);
  return ranked.slice(0, Math.max(30, env.DISPATCH_MAX_CANDIDATES));
}

export async function dispatchOrder(
  orderId: string,
  attempt = 1
): Promise<{
  offered: boolean;
  offerId?: string;
  riderId?: string;
  reason: string;
  failureCategory?: 'NO_ELIGIBLE_RIDER' | 'RIDER_CAPACITY_EXHAUSTED';
}> {
  const preOrderRes = await query<{
    id: string;
    order_number: number;
    status: string;
    assigned_rider_id: string | null;
    restaurant_lat: number;
    restaurant_lng: number;
  }>(
    `SELECT o.id, o.order_number, o.status, o.assigned_rider_id,
            r.lat AS restaurant_lat, r.lng AS restaurant_lng
     FROM orders o
     JOIN restaurants r ON r.id = o.restaurant_id
     WHERE o.id = $1`,
    [orderId]
  );

  const preOrder = preOrderRes.rows[0];
  if (!preOrder) {
    return { offered: false, reason: 'Order not found' };
  }
  if (preOrder.assigned_rider_id || !['READY', 'DISPATCHING'].includes(preOrder.status)) {
    return { offered: false, reason: `Order not dispatchable (status=${preOrder.status})` };
  }

  const candidates = await findRankedCandidates(
    preOrder.restaurant_lat,
    preOrder.restaurant_lng,
    orderId
  );

  return withTransaction(async (client) => {
    const orderRes = await client.query<{
      id: string;
      order_number: number;
      status: string;
      assigned_rider_id: string | null;
    }>('SELECT id, order_number, status, assigned_rider_id FROM orders WHERE id = $1 FOR UPDATE', [
      orderId
    ]);
    const order = orderRes.rows[0];
    if (!order || order.assigned_rider_id || !['READY', 'DISPATCHING'].includes(order.status)) {
      return { offered: false, reason: 'Order already assigned or no longer dispatchable' };
    }

    await client.query(
      `UPDATE dispatch_offers
       SET status = 'EXPIRED', responded_at = NOW()
       WHERE order_id = $1 AND status = 'PENDING' AND expires_at <= NOW()`,
      [orderId]
    );

    const existingPending = await client.query<{ id: string; rider_id: string }>(
      `SELECT id, rider_id FROM dispatch_offers WHERE order_id = $1 AND status = 'PENDING'`,
      [orderId]
    );
    if (existingPending.rows[0]) {
      return {
        offered: true,
        offerId: existingPending.rows[0].id,
        riderId: existingPending.rows[0].rider_id,
        reason: 'Active offer already pending'
      };
    }

    if (candidates.length === 0) {
      await client.query(
        `INSERT INTO order_events (order_id, event_type, actor_role, metadata)
         VALUES ($1, 'DISPATCH_NO_RIDERS_AVAILABLE', 'SYSTEM', $2::jsonb)`,
        [orderId, JSON.stringify({ attempt })]
      );
      return {
        offered: false,
        reason: 'No eligible online riders within search radius',
        failureCategory: 'NO_ELIGIBLE_RIDER'
      };
    }

    for (let idx = 0; idx < candidates.length; idx++) {
      const candidate = candidates[idx];
      const riderLock = await client.query<{
        id: string;
        status: string;
        active_order_count: number;
        capacity: number;
      }>(
        `SELECT id, status, active_order_count, capacity
         FROM riders
         WHERE id = $1
         FOR UPDATE`,
        [candidate.riderId]
      );
      const rider = riderLock.rows[0];
      if (!rider || rider.status !== 'ONLINE' || rider.active_order_count >= rider.capacity) {
        continue;
      }

      const pendingRes = await client.query<{ pending_count: number }>(
        `SELECT COUNT(*)::int AS pending_count
         FROM dispatch_offers
         WHERE rider_id = $1 AND status = 'PENDING' AND expires_at > NOW()`,
        [candidate.riderId]
      );
      const pendingCount = pendingRes.rows[0]?.pending_count ?? 0;
      if (rider.active_order_count + pendingCount >= rider.capacity) {
        continue;
      }

      const rankPosition = idx + 1;
      const reason = `Selected rank #${rankPosition} (score ${candidate.score}): ${candidate.distanceKm} km away, ${candidate.activeOrderCount}/${candidate.capacity} load, ${candidate.rating}★ rating, GPS fresh (${candidate.freshnessSeconds}s).`;

      const offerRes = await client.query<{ id: string; expires_at: string }>(
        `INSERT INTO dispatch_offers (
           order_id, rider_id, status, score, distance_km, reason, rank_position, expires_at
         )
         VALUES ($1, $2, 'PENDING', $3, $4, $5, $6, NOW() + make_interval(secs => $7))
         RETURNING id, expires_at`,
        [
          orderId,
          candidate.riderId,
          candidate.score,
          candidate.distanceKm,
          reason,
          rankPosition,
          env.DISPATCH_OFFER_TTL_SECONDS
        ]
      );
      const offer = offerRes.rows[0];

      await client.query(
        `INSERT INTO order_events (order_id, event_type, actor_role, metadata)
         VALUES ($1, 'DISPATCH_OFFER_SENT', 'SYSTEM', $2::jsonb)`,
        [
          orderId,
          JSON.stringify({
            offerId: offer.id,
            riderId: candidate.riderId,
            riderName: candidate.riderName,
            score: candidate.score,
            distanceKm: candidate.distanceKm,
            reason,
            expiresAt: offer.expires_at
          })
        ]
      );

      await insertOutboxEvent(client, 'dispatch_offer', offer.id, 'OFFER_CREATED', {
        offerId: offer.id,
        orderId,
        orderNumber: order.order_number,
        riderId: candidate.riderId,
        expiresAt: offer.expires_at,
        ttlSeconds: env.DISPATCH_OFFER_TTL_SECONDS
      });

      return {
        offered: true,
        offerId: offer.id,
        riderId: candidate.riderId,
        reason
      };
    }

    return {
      offered: false,
      reason: 'Candidates became capacity-exhausted or unavailable before lock',
      failureCategory: 'RIDER_CAPACITY_EXHAUSTED'
    };
  });
}

export async function acceptOfferAtomic(
  riderId: string,
  offerId: string
): Promise<{ order: Record<string, unknown>; offer: Record<string, unknown> }> {
  const preCheckError = await withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      order_id: string;
      rider_id: string;
      status: string;
      is_expired: boolean;
    }>(
      `SELECT id, order_id, rider_id, status, (expires_at <= NOW()) AS is_expired
       FROM dispatch_offers
       WHERE id = $1 AND rider_id = $2
       FOR UPDATE`,
      [offerId, riderId]
    );

    const row = res.rows[0];
    if (!row) {
      throw new AppError(404, 'OFFER_NOT_FOUND', 'Dispatch offer not found for this rider');
    }

    if (row.status === 'PENDING' && row.is_expired) {
      await client.query(
        `UPDATE dispatch_offers SET status = 'EXPIRED', responded_at = NOW() WHERE id = $1`,
        [row.id]
      );
      await client.query(
        `INSERT INTO order_events (order_id, event_type, actor_role, metadata)
         VALUES ($1, 'DISPATCH_OFFER_EXPIRED', 'SYSTEM', $2::jsonb)`,
        [row.order_id, JSON.stringify({ offerId: row.id, riderId })]
      );
      await insertOutboxEvent(client, 'order', row.order_id, 'DISPATCH_REQUESTED', {
        orderId: row.order_id,
        reason: 'OFFER_EXPIRED_ON_ACCEPT'
      });
      return new AppError(410, 'OFFER_EXPIRED', 'Dispatch offer has expired and cannot be accepted');
    }

    if (row.status === 'PENDING') {
      const riderState = await client.query<{
        status: string;
        active_order_count: number;
        capacity: number;
      }>('SELECT status, active_order_count, capacity FROM riders WHERE id = $1 FOR UPDATE', [
        riderId
      ]);
      const rd = riderState.rows[0];
      if (rd && (rd.status === 'OFFLINE' || rd.active_order_count >= rd.capacity)) {
        const isOffline = rd.status === 'OFFLINE';
        await client.query(
          `UPDATE dispatch_offers SET status = 'CANCELLED', responded_at = NOW() WHERE id = $1`,
          [row.id]
        );
        await client.query(
          `INSERT INTO order_events (order_id, event_type, actor_role, metadata)
           VALUES ($1, $2, 'SYSTEM', $3::jsonb)`,
          [
            row.order_id,
            isOffline ? 'DISPATCH_OFFER_CANCELLED_OFFLINE' : 'DISPATCH_OFFER_CANCELLED_CAPACITY',
            JSON.stringify({ offerId: row.id, riderId })
          ]
        );
        await insertOutboxEvent(client, 'order', row.order_id, 'DISPATCH_REQUESTED', {
          orderId: row.order_id,
          reason: isOffline ? 'RIDER_OFFLINE_ON_ACCEPT' : 'RIDER_CAPACITY_EXHAUSTED_ON_ACCEPT'
        });
        return isOffline
          ? new AppError(409, 'RIDER_OFFLINE', 'Offline riders cannot accept delivery offers')
          : new AppError(409, 'RIDER_CAPACITY_EXCEEDED', 'Rider has reached maximum order capacity');
      }
    }

    return null;
  });

  if (preCheckError) {
    throw preCheckError;
  }

  return withTransaction(async (client) => {
    const offerRes = await client.query<Record<string, unknown>>(
      `SELECT *, (expires_at <= NOW()) AS is_expired
       FROM dispatch_offers
       WHERE id = $1 AND rider_id = $2
       FOR UPDATE`,
      [offerId, riderId]
    );
    const offer = offerRes.rows[0];
    if (!offer) {
      throw new AppError(404, 'OFFER_NOT_FOUND', 'Dispatch offer not found');
    }
    if (offer.is_expired) {
      throw new AppError(410, 'OFFER_EXPIRED', 'Dispatch offer has expired');
    }
    if (offer.status !== 'PENDING') {
      throw new AppError(
        409,
        'OFFER_ALREADY_RESOLVED',
        `Offer is already ${String(offer.status)}`
      );
    }

    const orderRes = await client.query<{
      id: string;
      order_number: number;
      status: string;
      assigned_rider_id: string | null;
    }>(
      `SELECT id, order_number, status, assigned_rider_id
       FROM orders
       WHERE id = $1
       FOR UPDATE`,
      [offer.order_id]
    );
    const order = orderRes.rows[0];
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }
    if (order.assigned_rider_id || !['READY', 'DISPATCHING'].includes(order.status)) {
      throw new AppError(
        409,
        'ORDER_ALREADY_ASSIGNED',
        'Order has already been assigned or cancelled'
      );
    }

    const riderRes = await client.query<{
      id: string;
      status: string;
      active_order_count: number;
      capacity: number;
    }>(
      `SELECT id, status, active_order_count, capacity
       FROM riders
       WHERE id = $1
       FOR UPDATE`,
      [riderId]
    );
    const rider = riderRes.rows[0];
    if (!rider) {
      throw new AppError(404, 'RIDER_NOT_FOUND', 'Rider not found');
    }
    if (rider.status === 'OFFLINE') {
      throw new AppError(409, 'RIDER_OFFLINE', 'Offline riders cannot accept delivery offers');
    }
    if (rider.active_order_count >= rider.capacity) {
      throw new AppError(409, 'RIDER_CAPACITY_EXCEEDED', 'Rider has reached maximum order capacity');
    }

    const updatedOfferRes = await client.query<Record<string, unknown>>(
      `UPDATE dispatch_offers
       SET status = 'ACCEPTED', responded_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [offerId]
    );

    await client.query(
      `UPDATE dispatch_offers
       SET status = 'CANCELLED', responded_at = NOW()
       WHERE order_id = $1 AND id <> $2 AND status = 'PENDING'`,
      [order.id, offerId]
    );

    await client.query(
      `UPDATE riders
       SET active_order_count = active_order_count + 1,
           status = CASE WHEN active_order_count + 1 >= capacity THEN 'BUSY' ELSE status END,
           updated_at = NOW()
       WHERE id = $1`,
      [riderId]
    );

    const updatedOrderRes = await client.query<Record<string, unknown>>(
      `UPDATE orders
       SET assigned_rider_id = $2,
           status = 'RIDER_ASSIGNED',
           assigned_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [order.id, riderId]
    );

    await client.query(
      `INSERT INTO order_events (order_id, event_type, from_status, to_status, actor_role, metadata)
       VALUES ($1, 'RIDER_ASSIGNED', $2, 'RIDER_ASSIGNED', 'RIDER', $3::jsonb)`,
      [order.id, order.status, JSON.stringify({ offerId, riderId })]
    );

    await insertOutboxEvent(client, 'order', order.id, 'ORDER_ASSIGNED', {
      orderId: order.id,
      orderNumber: order.order_number,
      riderId,
      offerId,
      status: 'RIDER_ASSIGNED'
    });

    return {
      order: updatedOrderRes.rows[0],
      offer: updatedOfferRes.rows[0]
    };
  });
}

export async function rejectOfferAndReassign(
  riderId: string,
  offerId: string,
  reason = 'RIDER_REJECTED'
): Promise<Record<string, unknown>> {
  return withTransaction(async (client) => {
    const offerRes = await client.query<Record<string, unknown>>(
      `SELECT * FROM dispatch_offers WHERE id = $1 AND rider_id = $2 FOR UPDATE`,
      [offerId, riderId]
    );
    const offer = offerRes.rows[0];
    if (!offer) {
      throw new AppError(404, 'OFFER_NOT_FOUND', 'Offer not found');
    }
    if (offer.status !== 'PENDING') {
      throw new AppError(409, 'OFFER_ALREADY_RESOLVED', `Offer is already ${String(offer.status)}`);
    }

    const updatedRes = await client.query<Record<string, unknown>>(
      `UPDATE dispatch_offers
       SET status = 'REJECTED', responded_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [offerId]
    );

    await client.query(
      `INSERT INTO order_events (order_id, event_type, actor_role, metadata)
       VALUES ($1, 'DISPATCH_OFFER_REJECTED', 'RIDER', $2::jsonb)`,
      [offer.order_id, JSON.stringify({ offerId, riderId, reason })]
    );

    await insertOutboxEvent(client, 'order', String(offer.order_id), 'DISPATCH_REQUESTED', {
      orderId: offer.order_id,
      previousOfferId: offerId,
      reason
    });

    return updatedRes.rows[0];
  });
}

export async function expireOfferAndReassign(offerId: string): Promise<boolean> {
  return withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      order_id: string;
      rider_id: string;
      status: string;
      is_expired: boolean;
    }>(
      `SELECT id, order_id, rider_id, status, (expires_at <= NOW()) AS is_expired
       FROM dispatch_offers
       WHERE id = $1
       FOR UPDATE`,
      [offerId]
    );
    const offer = res.rows[0];
    if (!offer || offer.status !== 'PENDING' || !offer.is_expired) {
      return false;
    }

    await client.query(
      `UPDATE dispatch_offers SET status = 'EXPIRED', responded_at = NOW() WHERE id = $1`,
      [offer.id]
    );

    await client.query(
      `INSERT INTO order_events (order_id, event_type, actor_role, metadata)
       VALUES ($1, 'DISPATCH_OFFER_EXPIRED', 'SYSTEM', $2::jsonb)`,
      [offer.order_id, JSON.stringify({ offerId: offer.id, riderId: offer.rider_id })]
    );

    await insertOutboxEvent(client, 'order', offer.order_id, 'DISPATCH_REQUESTED', {
      orderId: offer.order_id,
      expiredOfferId: offer.id,
      reason: 'OFFER_TTL_EXPIRED'
    });

    return true;
  });
}

export async function markSilentRidersOffline(): Promise<number> {
  const { rows } = await query<{ id: string }>(
    `UPDATE riders
     SET status = 'OFFLINE', updated_at = NOW()
     WHERE status IN ('ONLINE', 'BUSY')
       AND active_order_count = 0
       AND (last_location_at IS NULL OR last_location_at < NOW() - make_interval(secs => $1))
     RETURNING id`,
    [env.RIDER_STALE_LOCATION_SECONDS]
  );

  for (const r of rows) {
    await redis.zrem(RIDER_GEO_KEY, r.id).catch(() => {});
  }
  return rows.length;
}

export async function sweepExpiredOffers(): Promise<number> {
  const { rows } = await query<{ id: string }>(
    `SELECT id FROM dispatch_offers
     WHERE status = 'PENDING' AND expires_at <= NOW()
     LIMIT 100`
  );
  let count = 0;
  for (const row of rows) {
    const expired = await expireOfferAndReassign(row.id);
    if (expired) count++;
  }
  return count;
}
