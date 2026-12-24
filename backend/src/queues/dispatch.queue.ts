import { Queue } from 'bullmq';
import { env } from '../config/env.js';

export const DISPATCH_QUEUE_NAME = 'tomato-dispatch';
export const OFFER_EXPIRY_QUEUE_NAME = 'tomato-offer-expiry';

export function getBullConnection() {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    maxRetriesPerRequest: null
  };
}

export const dispatchQueue = new Queue(DISPATCH_QUEUE_NAME, {
  connection: getBullConnection(),
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 1000
    },
    removeOnComplete: 500,
    removeOnFail: 500
  }
});

export const offerExpiryQueue = new Queue(OFFER_EXPIRY_QUEUE_NAME, {
  connection: getBullConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'fixed',
      delay: 1000
    },
    removeOnComplete: 500,
    removeOnFail: 500
  }
});
