import { Router } from 'express';
import {
  OPS_EVENTS_CHANNEL,
  ORDER_EVENTS_CHANNEL_PREFIX,
  redisSub
} from '../db/redis.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { computeOrderEtaAndRisk } from '../services/eta-risk.service.js';
import { getOrderDetailsAuthorized } from '../services/order.service.js';
import { paramStr } from '../utils/errors.js';

export const trackingRouter = Router();

trackingRouter.get('/orders/:id/track', authenticate, async (req, res, next) => {
  try {
    const order = await getOrderDetailsAuthorized(paramStr(req.params.id), req.user!);
    const risk = computeOrderEtaAndRisk(order as Parameters<typeof computeOrderEtaAndRisk>[0]);

    const snapshot = {
      orderId: order.id,
      orderNumber: order.order_number,
      status: order.status,
      paymentStatus: order.payment_status,
      restaurant: {
        id: order.restaurant_id,
        name: order.restaurant_name,
        address: order.restaurant_address,
        lat: order.restaurant_lat,
        lng: order.restaurant_lng
      },
      delivery: {
        address: order.delivery_address,
        lat: order.delivery_lat,
        lng: order.delivery_lng
      },
      rider: order.rider_id
        ? {
            id: order.rider_id,
            name: order.rider_name,
            phone: order.rider_phone,
            vehicleType: order.rider_vehicle_type,
            rating: Number(order.rider_rating),
            status: order.rider_status,
            lat: order.rider_lat,
            lng: order.rider_lng,
            lastLocationAt: order.rider_last_location_at,
            locationAgeSeconds: risk.riderLocationAgeSeconds,
            isStale: risk.isRiderStale,
            source: order.rider_location_source
          }
        : null,
      etaMinutes: risk.etaMinutes,
      distanceRemainingKm: risk.distanceRemainingKm,
      delayRisk: {
        level: risk.riskLevel,
        score: risk.riskScore,
        delayCategory: risk.delayCategory,
        delayReasons: risk.delayReasons,
        evidence: risk.evidence,
        validationDisclaimer: risk.validationDisclaimer
      },
      timeline: order.timeline
    };

    if (req.query.format === 'json') {
      res.json({ success: true, tracking: snapshot });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write('retry: 3000\n\n');

    const sendEvent = (eventName: string, payload: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${eventName}\n`);
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const channel = `${ORDER_EVENTS_CHANNEL_PREFIX}${String(order.id)}`;
    const subscriber = redisSub.duplicate();

    const onMessage = async (msgChannel: string, message: string) => {
      if (msgChannel !== channel || res.writableEnded) return;
      try {
        const parsed = JSON.parse(message);
        sendEvent('update', parsed);
        const refreshed = await getOrderDetailsAuthorized(String(order.id), req.user!);
        const refreshedRisk = computeOrderEtaAndRisk(
          refreshed as Parameters<typeof computeOrderEtaAndRisk>[0]
        );
        sendEvent('snapshot', {
          ...snapshot,
          status: refreshed.status,
          paymentStatus: refreshed.payment_status,
          rider: refreshed.rider_id
            ? {
                id: refreshed.rider_id,
                name: refreshed.rider_name,
                phone: refreshed.rider_phone,
                vehicleType: refreshed.rider_vehicle_type,
                rating: Number(refreshed.rider_rating),
                status: refreshed.rider_status,
                lat: refreshed.rider_lat,
                lng: refreshed.rider_lng,
                lastLocationAt: refreshed.rider_last_location_at,
                locationAgeSeconds: refreshedRisk.riderLocationAgeSeconds,
                isStale: refreshedRisk.isRiderStale,
                source: refreshed.rider_location_source
              }
            : null,
          etaMinutes: refreshedRisk.etaMinutes,
          distanceRemainingKm: refreshedRisk.distanceRemainingKm,
          delayRisk: {
            level: refreshedRisk.riskLevel,
            score: refreshedRisk.riskScore,
            delayCategory: refreshedRisk.delayCategory,
            delayReasons: refreshedRisk.delayReasons,
            evidence: refreshedRisk.evidence,
            validationDisclaimer: refreshedRisk.validationDisclaimer
          },
          timeline: refreshed.timeline
        });
      } catch {
        // ignore transient refresh error
      }
    };

    subscriber.on('message', onMessage);
    await subscriber.subscribe(channel).catch(() => {});

    sendEvent('snapshot', snapshot);

    const keepAlive = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 15_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      subscriber.off('message', onMessage);
      subscriber.unsubscribe(channel).catch(() => {});
      subscriber.quit().catch(() => {});
    });
  } catch (err) {
    next(err);
  }
});

trackingRouter.get('/ops/stream', authenticate, requireRole('ADMIN'), async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write('retry: 3000\n\n');

  const subscriber = redisSub.duplicate();
  const onMessage = (channel: string, message: string) => {
    if (channel !== OPS_EVENTS_CHANNEL || res.writableEnded) return;
    res.write(`event: ops\ndata: ${message}\n\n`);
  };

  subscriber.on('message', onMessage);
  await subscriber.subscribe(OPS_EVENTS_CHANNEL).catch(() => {});

  if (!res.writableEnded) {
    res.write(`event: connected\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`);
  }

  const keepAlive = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15_000);

  req.on('close', () => {
    clearInterval(keepAlive);
    subscriber.off('message', onMessage);
    subscriber.unsubscribe(OPS_EVENTS_CHANNEL).catch(() => {});
    subscriber.quit().catch(() => {});
  });
});
