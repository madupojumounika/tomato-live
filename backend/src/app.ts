import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { checkPostgresHealth } from './db/pool.js';
import { checkRedisHealth } from './db/redis.js';
import { openApiSpec } from './docs/openapi.js';
import { adminRouter } from './routes/admin.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { evalRouter } from './routes/eval.routes.js';
import { mediaRouter } from './routes/media.routes.js';
import { ordersRouter } from './routes/orders.routes.js';
import { paymentsRouter } from './routes/payments.routes.js';
import { restaurantsRouter } from './routes/restaurants.routes.js';
import { ridersRouter } from './routes/riders.routes.js';
import { supportRouter } from './routes/support.routes.js';
import { trackingRouter } from './routes/tracking.routes.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './utils/errors.js';
import { logger } from './utils/logger.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true
    })
  );

  app.use('/api/media', express.json({ limit: '8mb' }));

  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as express.Request).rawBody = buf;
      }
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.get('/health', async (_req, res) => {
    const [pgOk, redisOk] = await Promise.all([checkPostgresHealth(), checkRedisHealth()]);
    const ok = pgOk && redisOk;
    res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'degraded',
      postgres: pgOk,
      redis: redisOk,
      timestamp: new Date().toISOString()
    });
  });

  app.get('/docs/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api/auth', createRateLimiter({ windowMs: 60_000, max: 60, name: 'auth' }), authRouter);
  app.use('/api/eval', evalRouter);
  app.use('/api/restaurants', restaurantsRouter);
  app.use('/api/orders', createRateLimiter({ windowMs: 60_000, max: 120, name: 'orders' }), ordersRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/riders', ridersRouter);
  app.use('/api/support', createRateLimiter({ windowMs: 60_000, max: 40, name: 'support' }), supportRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/media', createRateLimiter({ windowMs: 60_000, max: 30, name: 'media' }), mediaRouter);
  app.use('/api', trackingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
