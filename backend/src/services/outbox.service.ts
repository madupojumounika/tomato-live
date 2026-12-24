import { PoolClient } from 'pg';
import { query } from '../db/pool.js';

export async function insertOutboxEvent(
  client: PoolClient,
  aggregateType: string,
  aggregateId: string,
  eventType: string,
  payload: Record<string, unknown>
): Promise<void> {
  await client.query(
    `INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, payload)
     VALUES ($1, $2, $3, $4::jsonb)`,
    [aggregateType, aggregateId, eventType, JSON.stringify(payload)]
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveOrderUuid(
  idOrNumber: string,
  client?: PoolClient
): Promise<string | null> {
  const cleaned = idOrNumber.trim().replace(/^#/, '');
  if (UUID_REGEX.test(cleaned)) {
    return cleaned;
  }
  if (/^\d+$/.test(cleaned)) {
    const num = Number.parseInt(cleaned, 10);
    const exec = client ? client.query.bind(client) : query;
    const res = await exec<{ id: string }>('SELECT id FROM orders WHERE order_number = $1', [num]);
    return res.rows[0]?.id ?? null;
  }
  return null;
}
