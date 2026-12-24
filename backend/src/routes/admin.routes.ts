import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { checkPostgresHealth, query } from '../db/pool.js';
import { checkRedisHealth } from '../db/redis.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { dispatchQueue, offerExpiryQueue } from '../queues/dispatch.queue.js';
import { getActiveOrdersRiskAssessments } from '../services/eta-risk.service.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('ADMIN'));

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [kpiRes, ridersRes, restaurantsRes, activeOrdersRes, recentEventsRes, delayAlerts] =
      await Promise.all([
        query(`
          SELECT
            COUNT(*)::int AS total_orders,
            COUNT(*) FILTER (WHERE status NOT IN ('DELIVERED', 'CANCELLED'))::int AS active_orders,
            COUNT(*) FILTER (WHERE status IN ('READY', 'DISPATCHING') AND assigned_rider_id IS NULL)::int AS waiting_assignment,
            COUNT(*) FILTER (WHERE status = 'DELIVERED')::int AS delivered_orders,
            ROUND(
              100.0 * COUNT(*) FILTER (WHERE status = 'DELIVERED' AND (estimated_delivery_at IS NULL OR delivered_at <= estimated_delivery_at + INTERVAL '5 minutes'))
              / NULLIF(COUNT(*) FILTER (WHERE status = 'DELIVERED'), 0),
              1
            ) AS on_time_rate_pct,
            ROUND(
              AVG(EXTRACT(EPOCH FROM (delivered_at - created_at)) / 60.0) FILTER (WHERE delivered_at IS NOT NULL),
              1
            ) AS avg_delivery_minutes,
            (SELECT COUNT(*) FILTER (WHERE status = 'ACCEPTED')::int FROM dispatch_offers) AS accepted_offers,
            (SELECT COUNT(*)::int FROM dispatch_offers) AS total_offers
          FROM orders
        `),
        query(
          `SELECT rd.*, u.name, u.phone,
                  COALESCE(EXTRACT(EPOCH FROM (NOW() - rd.last_location_at)), 99999)::int AS location_age_seconds,
                  (rd.last_location_at IS NOT NULL AND rd.last_location_at >= NOW() - make_interval(secs => $1)) AS is_location_fresh
           FROM riders rd
           JOIN users u ON u.id = rd.user_id
           ORDER BY rd.status ASC, u.name ASC`,
          [env.RIDER_STALE_LOCATION_SECONDS]
        ),
        query(`
          SELECT r.id, r.name, r.city, r.address, r.lat, r.lng, r.is_open, r.avg_prep_minutes, r.is_simulated
          FROM restaurants r
          WHERE r.is_public_catalog = TRUE
             OR EXISTS (
               SELECT 1 FROM orders o
               WHERE o.restaurant_id = r.id AND o.status NOT IN ('DELIVERED', 'CANCELLED')
             )
        `),
        query(`
          SELECT o.id, o.order_number, o.status, o.payment_status, o.total_cents,
                 o.delivery_address, o.delivery_lat, o.delivery_lng, o.created_at,
                 r.name AS restaurant_name, r.lat AS restaurant_lat, r.lng AS restaurant_lng,
                 ru.name AS rider_name, rd.last_lat AS rider_lat, rd.last_lng AS rider_lng
          FROM orders o
          JOIN restaurants r ON r.id = o.restaurant_id
          LEFT JOIN riders rd ON rd.id = o.assigned_rider_id
          LEFT JOIN users ru ON ru.id = rd.user_id
          WHERE o.status NOT IN ('DELIVERED', 'CANCELLED')
          ORDER BY o.created_at DESC
          LIMIT 50
        `),
        query(`
          SELECT oe.*, o.order_number
          FROM order_events oe
          JOIN orders o ON o.id = oe.order_id
          ORDER BY oe.created_at DESC
          LIMIT 25
        `),
        getActiveOrdersRiskAssessments()
      ]);

    const kpi = kpiRes.rows[0];
    const dispatchSuccessRate =
      kpi.total_offers > 0
        ? Number(((kpi.accepted_offers / kpi.total_offers) * 100).toFixed(1))
        : 100;

    res.json({
      success: true,
      kpis: {
        totalOrders: kpi.total_orders,
        activeOrders: kpi.active_orders,
        waitingAssignment: kpi.waiting_assignment,
        availableRiders: ridersRes.rows.filter((r) => r.status === 'ONLINE').length,
        busyRiders: ridersRes.rows.filter((r) => r.status === 'BUSY').length,
        offlineRiders: ridersRes.rows.filter((r) => r.status === 'OFFLINE').length,
        onTimeRatePct: Number(kpi.on_time_rate_pct ?? 100),
        avgDeliveryMinutes: Number(kpi.avg_delivery_minutes ?? 0),
        dispatchSuccessRatePct: dispatchSuccessRate
      },
      riders: ridersRes.rows,
      restaurants: restaurantsRes.rows,
      activeOrders: activeOrdersRes.rows,
      recentEvents: recentEventsRes.rows,
      delayAlerts: delayAlerts.filter((a) => a.riskLevel !== 'LOW')
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/dispatch', async (_req, res, next) => {
  try {
    const [offersRes, summaryRes] = await Promise.all([
      query(`
        SELECT d.*, o.order_number, o.status AS order_status, r.name AS restaurant_name, u.name AS rider_name
        FROM dispatch_offers d
        JOIN orders o ON o.id = d.order_id
        JOIN restaurants r ON r.id = o.restaurant_id
        JOIN riders rd ON rd.id = d.rider_id
        JOIN users u ON u.id = rd.user_id
        ORDER BY d.offered_at DESC
        LIMIT 100
      `),
      query(`
        SELECT
          COUNT(*)::int AS total_offers,
          COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'ACCEPTED')::int AS accepted,
          COUNT(*) FILTER (WHERE status = 'REJECTED')::int AS rejected,
          COUNT(*) FILTER (WHERE status = 'EXPIRED')::int AS expired,
          COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled
        FROM dispatch_offers
      `)
    ]);

    res.json({
      success: true,
      summary: summaryRes.rows[0],
      offers: offersRes.rows
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/analytics', async (_req, res, next) => {
  try {
    const [dailyTrend, statusBreakdown] = await Promise.all([
      query(`
        SELECT
          TO_CHAR(DATE_TRUNC('day', created_at), 'Dy') AS day,
          DATE_TRUNC('day', created_at)::date AS date,
          COUNT(*)::int AS orders,
          COUNT(*) FILTER (WHERE status = 'DELIVERED')::int AS delivered,
          ROUND(AVG(EXTRACT(EPOCH FROM (delivered_at - created_at)) / 60.0) FILTER (WHERE delivered_at IS NOT NULL), 1) AS avg_minutes
        FROM orders
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY DATE_TRUNC('day', created_at)
        ORDER BY date ASC
      `),
      query(`
        SELECT status, COUNT(*)::int AS count
        FROM orders
        GROUP BY status
        ORDER BY count DESC
      `)
    ]);

    res.json({
      success: true,
      dailyTrend: dailyTrend.rows,
      statusBreakdown: statusBreakdown.rows
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/health', async (_req, res, next) => {
  try {
    const [pgOk, redisOk, outboxRes, dispatchCounts, expiryCounts] = await Promise.all([
      checkPostgresHealth(),
      checkRedisHealth(),
      query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed,
          COUNT(*) FILTER (WHERE status = 'PUBLISHED')::int AS published
        FROM outbox_events
      `),
      dispatchQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed').catch(() => null),
      offerExpiryQueue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed').catch(() => null)
    ]);

    res.json({
      success: true,
      status: pgOk && redisOk ? 'HEALTHY' : 'DEGRADED',
      uptimeSeconds: Math.round(process.uptime()),
      postgres: { ok: pgOk },
      redis: { ok: redisOk },
      outbox: outboxRes.rows[0],
      queues: {
        dispatch: dispatchCounts,
        offerExpiry: expiryCounts
      }
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings', async (_req, res, next) => {
  try {
    const { rows } = await query('SELECT key, value, updated_at FROM system_settings ORDER BY key ASC');
    res.json({ success: true, settings: rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/settings', async (req, res, next) => {
  try {
    const body = z
      .object({
        key: z.string().min(1).max(100),
        value: z.record(z.unknown())
      })
      .parse(req.body);

    const { rows } = await query(
      `INSERT INTO system_settings (key, value, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (key) DO UPDATE
         SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()
       RETURNING *`,
      [body.key, JSON.stringify(body.value), req.user!.id]
    );
    res.json({ success: true, setting: rows[0] });
  } catch (err) {
    next(err);
  }
});
