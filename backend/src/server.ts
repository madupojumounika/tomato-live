import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { redis, redisPub, redisSub } from './db/redis.js';
import { logger } from './utils/logger.js';
import { startBackgroundWorkers, WorkerHandle } from './worker.js';

const app = createApp();
let workerHandle: WorkerHandle | null = null;

const server = app.listen(env.PORT, async () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Tomato Live API server listening');
  if (env.RUN_EMBEDDED_WORKER) {
    try {
      workerHandle = await startBackgroundWorkers();
    } catch (err) {
      logger.error({ err }, 'Failed starting embedded background worker');
    }
  }
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down API server');
  if (workerHandle) {
    await workerHandle.stop();
  }
  server.close(async () => {
    await Promise.allSettled([redis.quit(), redisPub.quit(), redisSub.quit(), pool.end()]);
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
