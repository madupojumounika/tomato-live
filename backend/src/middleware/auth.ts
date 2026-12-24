import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { AuthUser, UserRole } from '../types/domain.js';
import { AppError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      rawBody?: Buffer;
    }
  }
}

interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  riderId?: string | null;
}

export function signAuthToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      riderId: user.riderId ?? null
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.length > 0) {
    return queryToken;
  }
  return null;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    const { rows } = await query<{
      id: string;
      email: string;
      name: string;
      role: UserRole;
      is_active: boolean;
      rider_id: string | null;
    }>(
      `SELECT u.id, u.email, u.name, u.role, u.is_active, r.id AS rider_id
       FROM users u
       LEFT JOIN riders r ON r.user_id = u.id
       WHERE u.id = $1`,
      [decoded.sub]
    );

    const user = rows[0];
    if (!user || !user.is_active) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid or inactive user session');
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      riderId: user.rider_id
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token'));
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role ${req.user.role} is not authorized to perform this action`
        )
      );
      return;
    }
    next();
  };
}

export function requireEvalAccess(req: Request, _res: Response, next: NextFunction): void {
  const evalKey = req.headers['x-eval-key'];
  if (typeof evalKey === 'string' && evalKey === env.EVAL_ADMIN_KEY) {
    next();
    return;
  }

  const token = extractBearerToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      if (decoded.role === 'ADMIN') {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }

  if (env.NODE_ENV !== 'production') {
    next();
    return;
  }

  next(new AppError(403, 'FORBIDDEN', 'Evaluator or admin credentials required'));
}
