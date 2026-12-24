import { Job, Worker } from 'bullmq';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { redis, redisPub, redisSub } from './db/redis.js';
import {
  DISPATCH_QUEUE_NAME,
  getBullConnection,
  OFFER_EXPIRY_QUEUE_NAME
} from './queues/dispatch.queue.js';
import {
  dispatchOrder,
  expireOfferAndReassign,
  markSilentRidersOffline,
  sweepExpiredOffers
} from './services/dispatch.service.js';
import { processOutboxBatch } from './workers/outbox.relay.js';
import { logger } from './utils/logger.js';

export interface DispatchJobData {
  orderId: string;
  attempt?: number;
}

export interface OfferExpiryJobData {
  offerId: string;
}

type DispatchJobResult = Awaited<ReturnType<typeof dispatchOrder>>;

interface OfferExpiryJobResult {
  expired: boolean;
}

export interface WorkerHandle {
  stop: () => Promise<void>;
}

export async function startBackgroundWorkers(): Promise<WorkerHandle> {
  let isShuttingDown = false;
  logger.info('Starting Tomato Live background workers (outbox, dispatch, expiry, offline-detector)');

  const dispatchWorker = new Worker<DispatchJobData, DispatchJobResult>(
    DISPATCH_QUEUE_NAME,
    async (job: Job<DispatchJobData, DispatchJobResult>) => {
      const result = await dispatchOrder(job.data.orderId, job.data.attempt ?? 1);
      logger.info({ jobId: job.id, orderId: job.data.orderId, result }, 'Dispatch job processed');
      return result;
    },
    { connection: getBullConnection(), concurrency: 10 }
  );

  const expiryWorker = new Worker<OfferExpiryJobData, OfferExpiryJobResult>(
    OFFER_EXPIRY_QUEUE_NAME,
    async (job: Job<OfferExpiryJobData, OfferExpiryJobResult>) => {
      const expired = await expireOfferAndReassign(job.data.offerId);
      logger.info({ jobId: job.id, offerId: job.data.offerId, expired }, 'Offer expiry check');
      return { expired };
    },
    { connection: getBullConnection(), concurrency: 10 }
  );

  dispatchWorker.on('failed', (job: Job<DispatchJobData, DispatchJobResult> | undefined, err: Error) => {
    logger.error({ jobId: job?.id, err }, 'Dispatch worker job failed');
  });
  expiryWorker.on('failed', (job: Job<OfferExpiryJobData, OfferExpiryJobResult> | undefined, err: Error) => {
    logger.error({ jobId: job?.id, err }, 'Offer expiry worker job failed');
  });

  const outboxTimer = setInterval(async () => {
    if (isShuttingDown) return;
    try {
      await processOutboxBatch(50);
    } catch (err) {
      logger.error({ err }, 'Outbox relay loop error');
    }
  }, env.OUTBOX_POLL_INTERVAL_MS);

  const expirySweeperTimer = setInterval(async () => {
    if (isShuttingDown) return;
    try {
      const expiredCount = await sweepExpiredOffers();
      if (expiredCount > 0) {
        logger.info({ expiredCount }, 'Swept expired dispatch offers');
      }
    } catch (err) {
      logger.error({ err }, 'Expired offer sweeper error');
    }
  }, 3000);

  const offlineSweeperTimer = setInterval(async () => {
    if (isShuttingDown) return;
    try {
      const offlined = await markSilentRidersOffline();
      if (offlined > 0) {
        logger.info({ offlined }, 'Marked silent riders OFFLINE after stale location threshold');
      }
    } catch (err) {
      logger.error({ err }, 'Silent rider offline sweeper error');
    }
  }, 10_000);

  return {
    stop: async () => {
      if (isShuttingDown) return;
      isShuttingDown = true;
      clearInterval(outboxTimer);
      clearInterval(expirySweeperTimer);
      clearInterval(offlineSweeperTimer);
      await Promise.allSettled([dispatchWorker.close(), expiryWorker.close()]);
    }
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startBackgroundWorkers()
    .then((handle) => {
      const shutdown = async () => {
        await handle.stop();
        await Promise.allSettled([redis.quit(), redisPub.quit(), redisSub.quit(), pool.end()]);
        process.exit(0);
      };
      process.on('SIGINT', () => void shutdown());
      process.on('SIGTERM', () => void shutdown());
    })
    .catch((err) => {
      logger.fatal({ err }, 'Worker crashed on startup');
      process.exit(1);
    });
}
