import { withTransaction } from '../db/pool.js';
import {
  OPS_EVENTS_CHANNEL,
  ORDER_EVENTS_CHANNEL_PREFIX,
  redisPub
} from '../db/redis.js';
import { dispatchQueue, offerExpiryQueue } from '../queues/dispatch.queue.js';
import { logger } from '../utils/logger.js';

export async function processOutboxBatch(batchSize = 50): Promise<number> {
  const processedIds: string[] = [];

  await withTransaction(async (client) => {
    const { rows } = await client.query<{
      id: string;
      aggregate_type: string;
      aggregate_id: string;
      event_type: string;
      payload: Record<string, unknown>;
      attempts: number;
    }>(
      `SELECT id, aggregate_type, aggregate_id, event_type, payload, attempts
       FROM outbox_events
       WHERE status IN ('PENDING', 'FAILED')
         AND next_attempt_at <= NOW()
       ORDER BY created_at ASC
       LIMIT $1
       FOR UPDATE SKIP LOCKED`,
      [batchSize]
    );

    for (const evt of rows) {
      try {
        if (evt.event_type === 'DISPATCH_REQUESTED') {
          const orderId = String(evt.payload.orderId ?? evt.aggregate_id);
          await dispatchQueue.add(
            'dispatch-order',
            { orderId, attempt: Number(evt.payload.attempt ?? 1) },
            { jobId: `dispatch-${orderId}-${evt.id}` }
          );
        } else if (evt.event_type === 'OFFER_CREATED') {
          const offerId = String(evt.payload.offerId ?? evt.aggregate_id);
          const ttlSeconds = Number(evt.payload.ttlSeconds ?? 30);
          await offerExpiryQueue.add(
            'expire-offer',
            { offerId },
            { delay: ttlSeconds * 1000, jobId: `expire-${offerId}` }
          );
        }

        const envelope = JSON.stringify({
          id: evt.id,
          eventType: evt.event_type,
          aggregateType: evt.aggregate_type,
          aggregateId: evt.aggregate_id,
          payload: evt.payload,
          timestamp: new Date().toISOString()
        });

        await redisPub.publish(OPS_EVENTS_CHANNEL, envelope);
        if (evt.payload.orderId) {
          await redisPub.publish(
            `${ORDER_EVENTS_CHANNEL_PREFIX}${String(evt.payload.orderId)}`,
            envelope
          );
        }

        await client.query(
          `UPDATE outbox_events
           SET status = 'PUBLISHED', published_at = NOW(), attempts = attempts + 1
           WHERE id = $1`,
          [evt.id]
        );
        processedIds.push(evt.id);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown outbox error';
        logger.error({ err, outboxId: evt.id }, 'Failed publishing outbox event');
        await client.query(
          `UPDATE outbox_events
           SET status = 'FAILED',
               attempts = attempts + 1,
               last_error = $2,
               next_attempt_at = NOW() + INTERVAL '5 seconds'
           WHERE id = $1`,
          [evt.id, message]
        );
      }
    }
  });

  return processedIds.length;
}
