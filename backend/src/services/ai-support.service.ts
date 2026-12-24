import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { AuthUser } from '../types/domain.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { findRankedCandidates } from './dispatch.service.js';
import { computeOrderEtaAndRisk, getActiveOrdersRiskAssessments } from './eta-risk.service.js';
import { resolveOrderUuid } from './outbox.service.js';

export interface SupportAnswer {
  answer: string;
  provider: 'openai' | 'deterministic-fallback';
  toolsUsed: string[];
  data: Record<string, unknown>;
}

async function lookupOrderTool(orderRef: string, user: AuthUser): Promise<Record<string, unknown> | null> {
  const orderUuid = await resolveOrderUuid(orderRef);
  if (!orderUuid) return null;

  const { rows } = await query<{
    id: string;
    order_number: number;
    customer_id: string;
    restaurant_id: string;
    restaurant_name: string;
    restaurant_owner_id: string;
    assigned_rider_id: string | null;
    status: string;
    payment_status: string;
    total_cents: number;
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
    delivery_address: string;
    rider_name: string | null;
    rider_lat: number | null;
    rider_lng: number | null;
    rider_last_location_at: string | null;
    rider_status: string | null;
  }>(
    `SELECT o.*, r.name AS restaurant_name, r.lat AS restaurant_lat, r.lng AS restaurant_lng,
            r.owner_user_id AS restaurant_owner_id,
            ru.name AS rider_name, rd.last_lat AS rider_lat, rd.last_lng AS rider_lng,
            rd.last_location_at AS rider_last_location_at, rd.status AS rider_status
     FROM orders o
     JOIN restaurants r ON r.id = o.restaurant_id
     LEFT JOIN riders rd ON rd.id = o.assigned_rider_id
     LEFT JOIN users ru ON ru.id = rd.user_id
     WHERE o.id = $1`,
    [orderUuid]
  );

  const row = rows[0];
  if (!row) return null;

  const allowed =
    user.role === 'ADMIN' ||
    (user.role === 'CUSTOMER' && row.customer_id === user.id) ||
    (user.role === 'RESTAURANT' && row.restaurant_owner_id === user.id) ||
    (user.role === 'RIDER' && user.riderId && row.assigned_rider_id === user.riderId);

  if (!allowed) {
    throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this order.');
  }

  const assessment = computeOrderEtaAndRisk(row);
  return {
    orderId: row.id,
    orderNumber: row.order_number,
    status: row.status,
    paymentStatus: row.payment_status,
    restaurantName: row.restaurant_name,
    restaurantLat: row.restaurant_lat,
    restaurantLng: row.restaurant_lng,
    deliveryAddress: row.delivery_address,
    riderName: row.rider_name,
    riderStatus: row.rider_status,
    riderLat: row.rider_lat,
    riderLng: row.rider_lng,
    etaMinutes: assessment.etaMinutes,
    distanceRemainingKm: assessment.distanceRemainingKm,
    riderLocationAgeSeconds: assessment.riderLocationAgeSeconds,
    riskLevel: assessment.riskLevel,
    riskScore: assessment.riskScore,
    delayCategory: assessment.delayCategory,
    delayReasons: assessment.delayReasons,
    evidence: assessment.evidence
  };
}

function buildDeterministicResponse(
  question: string,
  toolData: Record<string, unknown>
): string {
  if (toolData.order && typeof toolData.order === 'object') {
    const o = toolData.order as Record<string, unknown>;
    if (o.error === 'FORBIDDEN') {
      return 'You do not have permission to view details for that order.';
    }
    const lines: string[] = [
      `Order #${o.orderNumber} (${o.restaurantName}) is currently **${o.status}** (payment: ${o.paymentStatus}).`
    ];
    if (o.riderName) {
      lines.push(
        `Assigned rider: ${o.riderName} (${o.riderStatus ?? 'UNKNOWN'}), ${
          o.distanceRemainingKm !== null ? `${o.distanceRemainingKm} km remaining` : 'distance unavailable'
        }, ETA ${o.etaMinutes !== null ? `~${o.etaMinutes} min` : 'unavailable'}.`
      );
    } else {
      lines.push('No rider is assigned yet.');
    }
    if (Array.isArray(o.evidence) && o.evidence.length > 0) {
      lines.push(
        `Delay classification: ${o.delayCategory ?? 'ON_TRACK'} (risk ${o.riskLevel}, score ${o.riskScore}/100). Evidence: ${(o.evidence as string[]).join(' ')}`
      );
    }
    if (Array.isArray(toolData.nearbyRiders)) {
      const riders = toolData.nearbyRiders as Array<Record<string, unknown>>;
      lines.push(
        riders.length > 0
          ? `Nearby eligible riders (${riders.length}): ${riders
              .slice(0, 3)
              .map((r) => `${r.riderName} (${r.distanceKm} km, load ${r.activeOrderCount}/${r.capacity})`)
              .join('; ')}.`
          : 'No eligible online riders found within the search radius.'
      );
    }
    return lines.join(' ');
  }

  if (Array.isArray(toolData.atRiskOrders)) {
    const risks = toolData.atRiskOrders as Array<Record<string, unknown>>;
    if (risks.length === 0) {
      return 'There are currently 0 active orders flagged at risk of missing their ETA.';
    }
    return (
      `Found ${risks.length} active order(s) with elevated delay risk:\n` +
      risks
        .slice(0, 5)
        .map(
          (r) =>
            `• Order #${r.orderNumber} [${r.riskLevel}, ${r.status}]: ${(r.evidence as string[]).join(' ')}`
        )
        .join('\n')
    );
  }

  if (Array.isArray(toolData.nearbyRiders)) {
    const riders = toolData.nearbyRiders as Array<Record<string, unknown>>;
    if (riders.length === 0) {
      return 'No eligible online riders with fresh GPS telemetry were found nearby.';
    }
    return (
      `Found ${riders.length} eligible rider(s) near the target restaurant:\n` +
      riders
        .slice(0, 5)
        .map(
          (r) =>
            `• ${r.riderName}: ${r.distanceKm} km away, ${r.activeOrderCount}/${r.capacity} active orders, ${r.rating}★, score ${r.score}`
        )
        .join('\n')
    );
  }

  if (toolData.opsSummary && typeof toolData.opsSummary === 'object') {
    const s = toolData.opsSummary as Record<string, unknown>;
    return `Live operations snapshot: ${s.activeOrders} active orders (${s.waitingAssignment} waiting for rider), ${s.onlineRiders} online riders, ${s.busyRiders} busy riders. Ask about a specific order number (e.g. #10423), nearby riders, or orders at risk of delay.`;
  }

  if (toolData.orderNotFound) {
    return `Order ${toolData.orderNotFound} was not found in live Tomato Live records. No status, rider location, or ETA data is available.`;
  }

  if (toolData.noOrdersForCustomer) {
    return 'No active or past orders were found for your account, so live order status, rider location, and ETA are currently unavailable.';
  }

  return `I checked live backend records for "${question}", but no specific order ID was matched. Try asking about a specific order number (for example #10423), available riders near a restaurant, or orders at risk of delay.`;
}

export async function answerSupportQuestion(
  question: string,
  user: AuthUser,
  context?: { orderId?: string; restaurantId?: string }
): Promise<SupportAnswer> {
  const toolsUsed: string[] = [];
  const data: Record<string, unknown> = {};
  const qLower = question.toLowerCase();

  const uuidMatch = question.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  const numMatch = question.match(/(?:order\s*#?|#)(\d{2,10})/i);
  const orderRef = context?.orderId ?? uuidMatch?.[0] ?? numMatch?.[1];

  if (orderRef) {
    toolsUsed.push('lookupOrderTool');
    const orderInfo = await lookupOrderTool(orderRef, user);
    if (orderInfo) {
      data.order = orderInfo;
      if (
        (qLower.includes('rider') || qLower.includes('nearby') || qLower.includes('assign')) &&
        typeof orderInfo.restaurantLat === 'number' &&
        typeof orderInfo.restaurantLng === 'number' &&
        user.role === 'ADMIN'
      ) {
        toolsUsed.push('findRankedCandidates');
        data.nearbyRiders = await findRankedCandidates(
          orderInfo.restaurantLat,
          orderInfo.restaurantLng,
          String(orderInfo.orderId)
        );
      }
    } else {
      data.orderNotFound = orderRef;
    }
  }

  if (
    !data.nearbyRiders &&
    (qLower.includes('rider') || qLower.includes('available') || qLower.includes('near'))
  ) {
    let lat = 17.4126;
    let lng = 78.4482;
    if (context?.restaurantId) {
      const restRes = await query<{ lat: number; lng: number }>(
        'SELECT lat, lng FROM restaurants WHERE id = $1',
        [context.restaurantId]
      );
      if (restRes.rows[0]) {
        lat = restRes.rows[0].lat;
        lng = restRes.rows[0].lng;
      }
    }
    if (user.role === 'ADMIN' || user.role === 'RESTAURANT') {
      toolsUsed.push('findRankedCandidates');
      data.nearbyRiders = await findRankedCandidates(lat, lng);
    }
  }

  if (qLower.includes('risk') || qLower.includes('delay') || qLower.includes('eta') || qLower.includes('late')) {
    if (user.role === 'ADMIN') {
      toolsUsed.push('getActiveOrdersRiskAssessments');
      const allRisks = await getActiveOrdersRiskAssessments();
      data.atRiskOrders = allRisks.filter((r) => r.riskLevel !== 'LOW');
    } else if (!data.order && !data.orderNotFound) {
      toolsUsed.push('lookupCustomerActiveOrder');
      const latest = await query<{ id: string }>(
        `SELECT id FROM orders WHERE customer_id = $1 ORDER BY (status NOT IN ('DELIVERED','CANCELLED')) DESC, created_at DESC LIMIT 1`,
        [user.id]
      );
      if (latest.rows[0]) {
        data.order = await lookupOrderTool(latest.rows[0].id, user);
      } else {
        data.noOrdersForCustomer = true;
      }
    }
  }

  if (toolsUsed.length === 0) {
    if (user.role === 'ADMIN') {
      toolsUsed.push('getOpsSummary');
      const summaryRes = await query(
        `SELECT
           (SELECT COUNT(*)::int FROM orders WHERE status NOT IN ('DELIVERED','CANCELLED')) AS "activeOrders",
           (SELECT COUNT(*)::int FROM orders WHERE status IN ('READY','DISPATCHING') AND assigned_rider_id IS NULL) AS "waitingAssignment",
           (SELECT COUNT(*)::int FROM riders WHERE status = 'ONLINE') AS "onlineRiders",
           (SELECT COUNT(*)::int FROM riders WHERE status = 'BUSY') AS "busyRiders"`
      );
      data.opsSummary = summaryRes.rows[0];
    } else {
      toolsUsed.push('lookupCustomerLatestOrder');
      const latest = await query<{ id: string }>(
        'SELECT id FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 1',
        [user.id]
      );
      if (latest.rows[0]) {
        data.order = await lookupOrderTool(latest.rows[0].id, user);
      } else {
        data.noOrdersForCustomer = true;
      }
    }
  }

  if (env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          temperature: 0.1,
          messages: [
            {
              role: 'system',
              content:
                'You are Tomato Live Operations & Support Assistant. Answer concisely using ONLY the verified JSON tool data provided. Never invent an order status, rider location, ETA, or count not present in the JSON.'
            },
            {
              role: 'user',
              content: `Question: ${question}\n\nVerified Backend Tool Data:\n${JSON.stringify(data, null, 2)}`
            }
          ]
        })
      });

      if (response.ok) {
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content?.trim();
        if (content) {
          return {
            answer: content,
            provider: 'openai',
            toolsUsed,
            data
          };
        }
      }
    } catch (err) {
      logger.warn({ err }, 'AI provider call failed; using deterministic tool-backed fallback');
    }
  }

  return {
    answer: buildDeterministicResponse(question, data),
    provider: 'deterministic-fallback',
    toolsUsed,
    data
  };
}
