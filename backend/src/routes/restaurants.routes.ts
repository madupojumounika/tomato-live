import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { AppError, paramStr } from '../utils/errors.js';

export const restaurantsRouter = Router();

const createMenuItemSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(400).default(''),
  category: z.string().min(2).max(60).default('Mains'),
  priceCents: z.number().int().positive(),
  prepMinutes: z.number().int().min(1).max(120).default(12),
  isVeg: z.boolean().default(true),
  imageUrl: z.string().optional(),
  isAvailable: z.boolean().default(true)
});

const updateMenuItemSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(400).optional(),
  category: z.string().min(2).max(60).optional(),
  priceCents: z.number().int().positive().optional(),
  prepMinutes: z.number().int().min(1).max(120).optional(),
  isVeg: z.boolean().optional(),
  isAvailable: z.boolean().optional()
});

restaurantsRouter.get('/meta/cities', async (_req, res, next) => {
  try {
    const { rows } = await query<{ city: string; count: number }>(
      `SELECT city, COUNT(*)::int AS count
       FROM restaurants
       WHERE is_public_catalog = TRUE
       GROUP BY city
       ORDER BY count DESC, city ASC`
    );
    res.json({ success: true, cities: rows });
  } catch (err) {
    next(err);
  }
});

restaurantsRouter.get('/dishes/recommended', async (req, res, next) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const params: unknown[] = [];
    let cityClause = '';
    if (city && city.toLowerCase() !== 'all') {
      params.push(city);
      cityClause = `AND r.city ILIKE $${params.length}`;
    }
    const { rows } = await query(
      `WITH ranked AS (
         SELECT m.*,
                r.name AS restaurant_name,
                r.city AS restaurant_city,
                r.rating AS restaurant_rating,
                r.delivery_time_label,
                r.delivery_fee_cents,
                r.min_order_cents,
                ROW_NUMBER() OVER (
                  PARTITION BY r.id
                  ORDER BY CASE WHEN m.category IN ('Beverages', 'Desserts', 'Ice Cream', 'Sides') THEN 1 ELSE 0 END ASC, m.id ASC
                ) AS kitchen_rank
         FROM menu_items m
         JOIN restaurants r ON r.id = m.restaurant_id
         WHERE m.is_available = TRUE AND r.is_open = TRUE AND r.is_public_catalog = TRUE ${cityClause}
       )
       SELECT id, restaurant_id, name, description, category, price_cents, is_available,
              prep_minutes, image_url, created_at, is_veg, customizations,
              restaurant_name, restaurant_city, restaurant_rating,
              delivery_time_label, delivery_fee_cents, min_order_cents
       FROM ranked
       ORDER BY kitchen_rank ASC, restaurant_rating DESC, prep_minutes ASC
       LIMIT 16`,
      params
    );
    res.json({ success: true, dishes: rows });
  } catch (err) {
    next(err);
  }
});

restaurantsRouter.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const cuisine = typeof req.query.cuisine === 'string' ? req.query.cuisine.trim() : '';
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const includeFixtures = req.query.includeFixtures === 'true';

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!includeFixtures) {
      conditions.push(`r.is_public_catalog = TRUE`);
    }

    if (city && city.toLowerCase() !== 'all' && city.toLowerCase() !== 'all india') {
      params.push(city);
      conditions.push(`r.city ILIKE $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(r.name ILIKE $${params.length} OR r.cuisine ILIKE $${params.length} OR r.city ILIKE $${params.length} OR r.description ILIKE $${params.length} OR EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND (m.name ILIKE $${params.length} OR m.category ILIKE $${params.length})))`
      );
    }
    if (cuisine) {
      params.push(`%${cuisine}%`);
      conditions.push(`r.cuisine ILIKE $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT r.*,
              (SELECT COUNT(*)::int FROM menu_items m WHERE m.restaurant_id = r.id AND m.is_available = TRUE) AS menu_count
       FROM restaurants r
       ${whereClause}
       ORDER BY r.rating DESC, r.name ASC`,
      params
    );

    res.json({ success: true, restaurants: rows });
  } catch (err) {
    next(err);
  }
});

restaurantsRouter.get('/:id', async (req, res, next) => {
  try {
    const restRes = await query('SELECT * FROM restaurants WHERE id = $1', [paramStr(req.params.id)]);
    const restaurant = restRes.rows[0];
    if (!restaurant) {
      throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    }

    const menuRes = await query(
      'SELECT * FROM menu_items WHERE restaurant_id = $1 ORDER BY category ASC, name ASC',
      [restaurant.id]
    );

    res.json({
      success: true,
      restaurant: {
        ...restaurant,
        menuItems: menuRes.rows
      }
    });
  } catch (err) {
    next(err);
  }
});

restaurantsRouter.get('/:id/analytics', authenticate, requireRole('RESTAURANT', 'ADMIN'), async (req, res, next) => {
  try {
    const restRes = await query<{ id: string; owner_user_id: string; name: string }>(
      'SELECT id, owner_user_id, name FROM restaurants WHERE id = $1',
      [paramStr(req.params.id)]
    );
    const restaurant = restRes.rows[0];
    if (!restaurant) {
      throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    }
    if (req.user!.role === 'RESTAURANT' && restaurant.owner_user_id !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this restaurant');
    }

    const statsRes = await query(
      `SELECT
         COUNT(*)::int AS total_orders,
         COUNT(*) FILTER (WHERE status = 'DELIVERED')::int AS delivered_orders,
         COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled_orders,
         COUNT(*) FILTER (WHERE status IN ('CONFIRMED','PREPARING','READY','DISPATCHING'))::int AS active_orders,
         COALESCE(SUM(total_cents) FILTER (WHERE payment_status = 'PAID'), 0)::bigint AS revenue_cents,
         ROUND(AVG(EXTRACT(EPOCH FROM (ready_at - preparing_at)) / 60.0) FILTER (WHERE ready_at IS NOT NULL AND preparing_at IS NOT NULL), 1) AS avg_prep_minutes
       FROM orders
       WHERE restaurant_id = $1`,
      [restaurant.id]
    );

    res.json({
      success: true,
      restaurantName: restaurant.name,
      analytics: statsRes.rows[0]
    });
  } catch (err) {
    next(err);
  }
});

restaurantsRouter.post('/:id/menu', authenticate, requireRole('RESTAURANT', 'ADMIN'), async (req, res, next) => {
  try {
    const restId = paramStr(req.params.id);
    const body = createMenuItemSchema.parse(req.body);
    const restRes = await query<{ id: string; owner_user_id: string }>(
      'SELECT id, owner_user_id FROM restaurants WHERE id = $1',
      [restId]
    );
    const restaurant = restRes.rows[0];
    if (!restaurant) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    if (req.user!.role === 'RESTAURANT' && restaurant.owner_user_id !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this restaurant');
    }

    const { rows } = await query(
      `INSERT INTO menu_items (restaurant_id, name, description, category, price_cents, prep_minutes, is_veg, image_url, is_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        restId,
        body.name,
        body.description,
        body.category,
        body.priceCents,
        body.prepMinutes,
        body.isVeg,
        body.imageUrl ?? null,
        body.isAvailable
      ]
    );

    res.status(201).json({ success: true, item: rows[0] });
  } catch (err) {
    next(err);
  }
});

restaurantsRouter.patch('/:id/menu/:itemId', authenticate, requireRole('RESTAURANT', 'ADMIN'), async (req, res, next) => {
  try {
    const restId = paramStr(req.params.id);
    const itemId = paramStr(req.params.itemId);
    const body = updateMenuItemSchema.parse(req.body);

    const restRes = await query<{ id: string; owner_user_id: string }>(
      'SELECT id, owner_user_id FROM restaurants WHERE id = $1',
      [restId]
    );
    const restaurant = restRes.rows[0];
    if (!restaurant) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    if (req.user!.role === 'RESTAURANT' && restaurant.owner_user_id !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this restaurant');
    }

    const { rows } = await query(
      `UPDATE menu_items
       SET name = COALESCE($3, name),
           description = COALESCE($4, description),
           category = COALESCE($5, category),
           price_cents = COALESCE($6, price_cents),
           prep_minutes = COALESCE($7, prep_minutes),
           is_veg = COALESCE($8, is_veg),
           is_available = COALESCE($9, is_available)
       WHERE id = $1 AND restaurant_id = $2
       RETURNING *`,
      [
        itemId,
        restId,
        body.name ?? null,
        body.description ?? null,
        body.category ?? null,
        body.priceCents ?? null,
        body.prepMinutes ?? null,
        body.isVeg ?? null,
        body.isAvailable ?? null
      ]
    );

    if (!rows[0]) throw new AppError(404, 'MENU_ITEM_NOT_FOUND', 'Menu item not found');
    res.json({ success: true, item: rows[0] });
  } catch (err) {
    next(err);
  }
});

restaurantsRouter.patch('/:id', authenticate, requireRole('RESTAURANT', 'ADMIN'), async (req, res, next) => {
  try {
    const restId = paramStr(req.params.id);
    const body = z
      .object({
        isOpen: z.boolean().optional(),
        avgPrepMinutes: z.number().int().min(5).max(90).optional(),
        description: z.string().max(400).optional(),
        promoBadge: z.string().max(40).nullable().optional(),
        deliveryTimeLabel: z.string().max(40).optional()
      })
      .parse(req.body);

    const restRes = await query<{ id: string; owner_user_id: string }>(
      'SELECT id, owner_user_id FROM restaurants WHERE id = $1',
      [restId]
    );
    const restaurant = restRes.rows[0];
    if (!restaurant) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    if (req.user!.role === 'RESTAURANT' && restaurant.owner_user_id !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this restaurant');
    }

    const { rows } = await query(
      `UPDATE restaurants
       SET is_open = COALESCE($2, is_open),
           avg_prep_minutes = COALESCE($3, avg_prep_minutes),
           description = COALESCE($4, description),
           promo_badge = CASE WHEN $5::boolean THEN $6 ELSE promo_badge END,
           delivery_time_label = COALESCE($7, delivery_time_label),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        restId,
        body.isOpen ?? null,
        body.avgPrepMinutes ?? null,
        body.description ?? null,
        body.promoBadge !== undefined,
        body.promoBadge ?? null,
        body.deliveryTimeLabel ?? null
      ]
    );
    res.json({ success: true, restaurant: rows[0] });
  } catch (err) {
    next(err);
  }
});
