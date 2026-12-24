import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { haversineKm } from './dispatch.service.js';

export type DelayCategory =
  | 'ON_TRACK'
  | 'PREP_DELAY'
  | 'DISPATCH_DELAY'
  | 'RIDER_OFFLINE'
  | 'STALE_GPS'
  | 'ETA_OVERRUN'
  | 'ORDER_AGING';

export interface DelayRiskAssessment {
  orderId: string;
  orderNumber: number;
  status: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  riskScore: number;
  delayCategory: DelayCategory;
  delayReasons: string[];
  etaMinutes: number | null;
  distanceRemainingKm: number | null;
  riderLocationAgeSeconds: number | null;
  isRiderStale: boolean;
  evidence: string[];
  validationDisclaimer: string;
}

export function computeOrderEtaAndRisk(row: {
  id: string;
  order_number: number;
  status: string;
  created_at: string | Date;
  preparing_at: string | Date | null;
  ready_at: string | Date | null;
  assigned_at: string | Date | null;
  estimated_prep_minutes: number;
  estimated_delivery_at: string | Date | null;
  restaurant_lat: number;
  restaurant_lng: number;
  delivery_lat: number;
  delivery_lng: number;
  rider_lat: number | null;
  rider_lng: number | null;
  rider_last_location_at: string | Date | null;
  rider_status: string | null;
}): DelayRiskAssessment {
  const nowMs = Date.now();
  const createdAgeMin = (nowMs - new Date(row.created_at).getTime()) / 60_000;
  const prepElapsedMin = row.preparing_at
    ? (nowMs - new Date(row.preparing_at).getTime()) / 60_000
    : 0;
  const readyWaitMin = row.ready_at && !row.assigned_at
    ? (nowMs - new Date(row.ready_at).getTime()) / 60_000
    : 0;

  const riderLocationAgeSeconds = row.rider_last_location_at
    ? Math.max(0, Math.round((nowMs - new Date(row.rider_last_location_at).getTime()) / 1000))
    : null;
  const isRiderStale =
    riderLocationAgeSeconds !== null && riderLocationAgeSeconds > env.RIDER_STALE_LOCATION_SECONDS;

  let distanceRemainingKm: number | null = null;
  let etaMinutes: number | null = null;

  if (row.status === 'DELIVERED') {
    distanceRemainingKm = 0;
    etaMinutes = 0;
  } else if (row.status !== 'CANCELLED') {
    const restToDropKm = haversineKm(
      row.restaurant_lat,
      row.restaurant_lng,
      row.delivery_lat,
      row.delivery_lng
    );

    if (row.rider_lat !== null && row.rider_lng !== null && ['RIDER_ASSIGNED', 'PICKED_UP', 'ON_THE_WAY'].includes(row.status)) {
      if (row.status === 'RIDER_ASSIGNED') {
        const riderToRest = haversineKm(
          row.rider_lat,
          row.rider_lng,
          row.restaurant_lat,
          row.restaurant_lng
        );
        distanceRemainingKm = Number((riderToRest + restToDropKm).toFixed(2));
      } else {
        distanceRemainingKm = Number(
          haversineKm(row.rider_lat, row.rider_lng, row.delivery_lat, row.delivery_lng).toFixed(2)
        );
      }
      etaMinutes = Math.max(2, Math.round(distanceRemainingKm / 0.4 + 2));
    } else {
      distanceRemainingKm = Number(restToDropKm.toFixed(2));
      const remainingPrep = Math.max(0, row.estimated_prep_minutes - prepElapsedMin);
      etaMinutes = Math.max(5, Math.round(remainingPrep + restToDropKm / 0.4 + 4));
    }
  }

  const evidence: string[] = [];
  const delayReasons: string[] = [];
  let delayCategory: DelayCategory = 'ON_TRACK';
  let riskScore = 0;

  if (row.status === 'PREPARING' && prepElapsedMin > row.estimated_prep_minutes + 3) {
    riskScore += 35;
    delayReasons.push('PREP_ELAPSED');
    if (delayCategory === 'ON_TRACK') delayCategory = 'PREP_DELAY';
    evidence.push(
      `Preparation elapsed ${Math.round(prepElapsedMin)} min exceeds estimated ${row.estimated_prep_minutes} min.`
    );
  }

  if (['READY', 'DISPATCHING'].includes(row.status) && readyWaitMin > 2) {
    riskScore += 35;
    delayReasons.push('DISPATCH_WAIT');
    if (delayCategory === 'ON_TRACK') delayCategory = 'DISPATCH_DELAY';
    evidence.push(
      `Order has been waiting for rider assignment for ${readyWaitMin.toFixed(1)} min since READY.`
    );
  }

  if (row.rider_status === 'OFFLINE' && ['RIDER_ASSIGNED', 'PICKED_UP', 'ON_THE_WAY'].includes(row.status)) {
    riskScore += 45;
    delayReasons.push('RIDER_OFFLINE');
    delayCategory = 'RIDER_OFFLINE';
    evidence.push('Assigned rider is currently OFFLINE.');
  } else if (isRiderStale && ['RIDER_ASSIGNED', 'PICKED_UP', 'ON_THE_WAY'].includes(row.status)) {
    riskScore += 30;
    delayReasons.push('STALE_GPS');
    if (delayCategory === 'ON_TRACK') delayCategory = 'STALE_GPS';
    evidence.push(
      `Rider GPS telemetry is stale (${riderLocationAgeSeconds}s old; threshold ${env.RIDER_STALE_LOCATION_SECONDS}s).`
    );
  }

  if (row.estimated_delivery_at && etaMinutes !== null) {
    const projectedAtMs = nowMs + etaMinutes * 60_000;
    const promisedMs = new Date(row.estimated_delivery_at).getTime();
    const overrunMin = Math.round((projectedAtMs - promisedMs) / 60_000);
    if (overrunMin > 5) {
      riskScore += 35;
      delayReasons.push('PROMISED_ETA_OVERRUN');
      if (delayCategory === 'ON_TRACK') delayCategory = 'ETA_OVERRUN';
      evidence.push(`Projected arrival exceeds promised ETA by ~${overrunMin} min.`);
    }
  }

  if (createdAgeMin > 35 && !['DELIVERED', 'CANCELLED'].includes(row.status)) {
    riskScore += 20;
    delayReasons.push('ORDER_AGE_HIGH');
    if (delayCategory === 'ON_TRACK') delayCategory = 'ORDER_AGING';
    evidence.push(`Total order age is ${Math.round(createdAgeMin)} min.`);
  }

  if (evidence.length === 0) {
    evidence.push('Order is progressing within normal prep, dispatch, and GPS freshness thresholds.');
  }

  const clampedScore = Math.min(100, riskScore);
  const riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' =
    clampedScore >= 60 ? 'HIGH' : clampedScore >= 30 ? 'MEDIUM' : 'LOW';

  return {
    orderId: row.id,
    orderNumber: row.order_number,
    status: row.status,
    riskLevel,
    riskScore: clampedScore,
    delayCategory,
    delayReasons,
    etaMinutes,
    distanceRemainingKm,
    riderLocationAgeSeconds,
    isRiderStale,
    evidence,
    validationDisclaimer:
      'Deterministic heuristic risk signal based on live DB timestamps and GPS telemetry; not an empirically calibrated ML model.'
  };
}

export async function getActiveOrdersRiskAssessments(): Promise<DelayRiskAssessment[]> {
  const { rows } = await query<{
    id: string;
    order_number: number;
    status: string;
    created_at: string;
    preparing_at: string | null;
    ready_at: string | null;
    assigned_at: string | null;
    estimated_prep_minutes: number;
    estimated_delivery_at: string | null;
    restaurant_lat: number;
    restaurant_lng: number;
    delivery_lat: number;
    delivery_lng: number;
    rider_lat: number | null;
    rider_lng: number | null;
    rider_last_location_at: string | null;
    rider_status: string | null;
  }>(
    `SELECT o.id, o.order_number, o.status, o.created_at, o.preparing_at, o.ready_at,
            o.assigned_at, o.estimated_prep_minutes, o.estimated_delivery_at,
            r.lat AS restaurant_lat, r.lng AS restaurant_lng,
            o.delivery_lat, o.delivery_lng,
            rd.last_lat AS rider_lat, rd.last_lng AS rider_lng,
            rd.last_location_at AS rider_last_location_at, rd.status AS rider_status
     FROM orders o
     JOIN restaurants r ON r.id = o.restaurant_id
     LEFT JOIN riders rd ON rd.id = o.assigned_rider_id
     WHERE o.status NOT IN ('DELIVERED', 'CANCELLED')
     ORDER BY o.created_at ASC`
  );

  return rows
    .map(computeOrderEtaAndRisk)
    .sort((a, b) => b.riskScore - a.riskScore);
}
