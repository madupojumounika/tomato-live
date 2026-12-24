import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { authenticate, signAuthToken } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { UserRole } from '../types/domain.js';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8),
  name: z.string().min(2).max(120),
  phone: z.string().min(6).max(24).optional(),
  role: z.enum(['CUSTOMER', 'RESTAURANT', 'RIDER', 'ADMIN']).default('CUSTOMER'),
  vehicleType: z.enum(['SCOOTER', 'MOTORCYCLE', 'E_BIKE', 'CAR']).optional(),
  capacity: z.number().int().min(1).max(5).optional(),
  restaurantName: z.string().min(2).max(120).optional(),
  restaurantAddress: z.string().min(4).max(250).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional()
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1)
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 10);

    const created = await withTransaction(async (client) => {
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [body.email]);
      if (existing.rowCount && existing.rowCount > 0) {
        throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
      }

      const userRes = await client.query<{
        id: string;
        email: string;
        name: string;
        role: UserRole;
        phone: string | null;
      }>(
        `INSERT INTO users (email, password_hash, name, phone, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, email, name, role, phone`,
        [body.email, passwordHash, body.name, body.phone ?? null, body.role]
      );
      const user = userRes.rows[0];
      let riderId: string | null = null;
      let restaurantId: string | null = null;

      if (body.role === 'RIDER') {
        const riderRes = await client.query<{ id: string }>(
          `INSERT INTO riders (user_id, vehicle_type, status, capacity, last_lat, last_lng, last_location_at, location_source)
           VALUES ($1, $2, 'OFFLINE', $3, $4::double precision, $5::double precision, CASE WHEN $4::double precision IS NOT NULL THEN NOW() ELSE NULL END, 'REGISTRATION')
           RETURNING id`,
          [
            user.id,
            body.vehicleType ?? 'SCOOTER',
            body.capacity ?? 2,
            body.lat ?? null,
            body.lng ?? null
          ]
        );
        riderId = riderRes.rows[0].id;
      } else if (body.role === 'RESTAURANT') {
        const restName = body.restaurantName ?? `${body.name}'s Kitchen`;
        const restRes = await client.query<{ id: string }>(
          `INSERT INTO restaurants (owner_user_id, name, address, lat, lng)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [
            user.id,
            restName,
            body.restaurantAddress ?? 'Hyderabad Central',
            body.lat ?? 17.4126,
            body.lng ?? 78.4482
          ]
        );
        restaurantId = restRes.rows[0].id;
        return { user, riderId, restaurantId, restaurants: [{ id: restaurantId, name: restName }] };
      }

      return { user, riderId, restaurantId, restaurants: [] as Array<{ id: string; name: string }> };
    });

    const token = signAuthToken({
      id: created.user.id,
      email: created.user.email,
      name: created.user.name,
      role: created.user.role,
      riderId: created.riderId
    });

    res.status(201).json({
      success: true,
      token,
      user: {
        id: created.user.id,
        email: created.user.email,
        name: created.user.name,
        role: created.user.role,
        riderId: created.riderId,
        restaurantId: created.restaurantId,
        restaurants: created.restaurants
      }
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const { rows } = await query<{
      id: string;
      email: string;
      password_hash: string;
      name: string;
      role: UserRole;
      is_active: boolean;
      rider_id: string | null;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.name, u.role, u.is_active, r.id AS rider_id
       FROM users u
       LEFT JOIN riders r ON r.user_id = u.id
       WHERE u.email = $1`,
      [body.email]
    );

    const user = rows[0];
    if (!user || !(await bcrypt.compare(body.password, user.password_hash))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    if (!user.is_active) {
      throw new AppError(403, 'ACCOUNT_DISABLED', 'User account is disabled');
    }

    const token = signAuthToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      riderId: user.rider_id
    });

    const restaurantsRes =
      user.role === 'RESTAURANT'
        ? await query<{ id: string; name: string }>(
            'SELECT id, name FROM restaurants WHERE owner_user_id = $1',
            [user.id]
          )
        : { rows: [] };

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        riderId: user.rider_id,
        restaurants: restaurantsRes.rows
      }
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const restaurantsRes =
      req.user!.role === 'RESTAURANT'
        ? await query<{ id: string; name: string }>(
            'SELECT id, name FROM restaurants WHERE owner_user_id = $1',
            [req.user!.id]
          )
        : { rows: [] };

    res.json({
      success: true,
      user: {
        ...req.user,
        restaurants: restaurantsRes.rows
      }
    });
  } catch (err) {
    next(err);
  }
});
