import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export const RIDER_GEO_KEY = 'riders:geo';
export const RIDER_HEARTBEAT_PREFIX = 'rider:heartbeat:';
export const ORDER_EVENTS_CHANNEL_PREFIX = 'order:events:';
export const OPS_EVENTS_CHANNEL = 'ops:events';

export function createRedisClient(name: string): Redis {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    retryStrategy(times) {
      return Math.min(times * 200, 3000);
    }
  });

  client.on('error', (err) => {
    logger.warn({ err, redisClient: name }, 'Redis connection error');
  });

  return client;
}

export const redis = createRedisClient('main');
export const redisPub = createRedisClient('pub');
export const redisSub = createRedisClient('sub');

export async function checkRedisHealth(): Promise<boolean> {
  try {
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch {
    return false;
  }
}
