# Tomato Live — System Architecture & Engineering Reference

Tomato Live is an event-driven food delivery, intelligent rider dispatch, and real-time tracking backend built with **Node.js, Express, TypeScript, PostgreSQL, Redis (GEO + Pub/Sub), BullMQ, and Server-Sent Events (SSE)**, paired with a React + Leaflet frontend.

---

## 1. System Topology & Process Model

Tomato Live is structured into an HTTP/SSE API server (`src/server.ts`) and an asynchronous background worker runtime (`src/worker.ts`) backed by PostgreSQL (transactional state) and Redis (geospatial index, queues, and Pub/Sub).

```text
  Clients / Evaluators / Rider 5s Telemetry
         │                       │
         ▼ (REST + Raw Webhook)  ▼ (SSE: /api/orders/:id/track, /api/ops/stream)
  ┌──────────────────────────────────────────────────────────────────┐
  │ tomato-live-api (src/server.ts)                                  │
  │  • JWT + RBAC + Resource Ownership + Rate Limiting               │
  │  • Raw-body HMAC-SHA256 Webhook Verification                     │
  │  • Idempotent Order Creation (Idempotency-Key + Payload Hash)    │
  │  • Throttled 5s Rider GPS Ingestion -> Redis GEO & Pub/Sub       │
  │  • Optional Embedded Worker (when RUN_EMBEDDED_WORKER=true)      │
  └───────────┬───────────────────────────────┬──────────────────────┘
              │ ACID Transactions             │ GEOADD / SET / PUBLISH
              ▼                               ▼
  ┌───────────────────────────┐   ┌──────────────────────────────────┐
  │ PostgreSQL (Truth)        │   │ Redis (Ephemeral + Queues)       │
  │  • users, restaurants     │   │  • riders:geo (GEO index)        │
  │  • menu_items, riders     │   │  • rider:heartbeat:<id>          │
  │  • orders, order_items    │   │  • rider:db_sync:<id>            │
  │  • order_events           │   │  • rider:loc_hist:<id>           │
  │  • dispatch_offers        │   │  • BullMQ: tomato-dispatch       │
  │  • outbox_events          │   │  • BullMQ: tomato-offer-expiry   │
  │  • payment_webhooks       │   │  • Pub/Sub: ops:events &         │
  │  • idempotency_records    │   │             order:events:<id>    │
  └───────────▲───────────────┘   └────────────────▲─────────────────┘
              │ FOR UPDATE SKIP LOCKED             │ Enqueue & Process
              └───────────┬────────────────────────┘
                          │
  ┌──────────────────────────────────────────────────────────────────┐
  │ Background Worker Runtime (src/worker.ts)                        │
  │  • Transactional Outbox Relay (every OUTBOX_POLL_INTERVAL_MS)    │
  │  • BullMQ Dispatch Worker (tomato-dispatch, concurrency=10)      │
  │  • BullMQ Expiry Worker (tomato-offer-expiry, concurrency=10)    │
  │  • Stale Offer Sweeper (3s) & Idle Silent Rider Detector (10s)   │
  └──────────────────────────────────────────────────────────────────┘
```

### Runtime Modes (`RUN_EMBEDDED_WORKER`)

| Mode | Configuration | Behavior | Trade-off |
| :--- | :--- | :--- | :--- |
| **Dedicated Worker** | `RUN_EMBEDDED_WORKER=false` on API; separate `npm run start:worker` process | API serves REST/SSE only; one dedicated worker runs BullMQ + timers. Configured in `render.yaml` (`tomato-live-api` + `tomato-live-worker`) and `docker-compose.yml`. | Isolates queue CPU/retries from HTTP latency; requires a worker compute tier on Render (`type: worker` is unavailable on Render's Free plan). |
| **Embedded Worker** | `RUN_EMBEDDED_WORKER=true` (code default in `src/config/env.ts`) | `src/server.ts` calls `startBackgroundWorkers()` on listen inside the single Node process. | Runs in one free Web Service container when no separate worker is provisioned; must **not** be scaled beyond 1 API replica without disabling embedded timers to avoid duplicate pollers. |

---

## 2. Source-of-Truth Division: PostgreSQL vs. Redis

| Concern | Primary Store | Why It Lives There |
| :--- | :--- | :--- |
| Orders, items, status transitions, payment ledger, idempotency keys | **PostgreSQL** | Requires ACID transactions, foreign keys, and deterministic conflict detection (`409` vs `201` replay). |
| Dispatch offers, rider assignments, and capacity invariants | **PostgreSQL** | Partial unique indexes and row-level `FOR UPDATE` locks guarantee zero double-assignment independent of Redis state. |
| Authoritative offer expiry clock (`expires_at <= NOW()`) | **PostgreSQL** | Prevents clock-skew acceptance races between Node workers and Redis TTL delays. |
| Nearest-rider radius search (`GEOSEARCH riders:geo`) | **Redis** | Sub-millisecond spatial lookup on 5s pings; PostgreSQL Haversine filtering acts as fallback if Redis is unavailable. |
| Write-amplification throttling (`rider:db_sync`, `rider:loc_hist`) | **Redis** | Atomic `SET ... EX ... NX` locks absorb frequent 5s stationary GPS pings without hammering Postgres. |
| Async dispatch/expiry queues & live SSE event distribution | **Redis (BullMQ + Pub/Sub)** | Decouples HTTP request latency from candidate ranking, 30s expiry delays, and real-time fanout. |

---

## 3. Authentication, RBAC & Error Contract (M1)

- **JWT Verification (`src/middleware/auth.ts`)**: `authenticate` extracts tokens from `Authorization: Bearer <token>` or `?token=<token>` (required for browser `EventSource` SSE streams), verifies `JWT_SECRET`, and re-queries PostgreSQL (`users.is_active` and `riders.id`) so deactivated accounts are rejected immediately.
- **Role & Ownership Enforcement**: `requireRole(...)` guards role endpoints while domain queries enforce resource ownership (`customer_id`, `restaurant.owner_user_id`, or `assigned_rider_id` / `riderId`).
- **Rate Limiting**: In-memory sliding/fixed-window rate limiters guard `/api/auth` (`60 req/min`), `/api/orders` (`120 req/min`), `/api/support` (`40 req/min`), and `/api/media` (`30 req/min`).
- **Uniform Error Envelope (`src/utils/errors.ts`)**: Validation (`ZodError`), domain conflicts (`AppError`), Postgres constraint codes (`23505`, `23514`, `22P02`), and payload limit errors (`413`) serialize consistently as:
  ```json
  { "success": false, "error": { "code": "ERROR_CODE", "message": "...", "details": "..." } }
  ```

---

## 4. Order Lifecycle State Machine & Idempotency (M2)

Implemented transitions in `ORDER_TRANSITIONS` (`src/types/domain.ts`):

```text
  PLACED ──(payment.succeeded)──▶ CONFIRMED ──▶ ACCEPTED ──▶ PREPARING ──▶ READY / DISPATCHING
     │                                                                            │
     └──(direct kitchen accept after PAID, M2 contract)───────────────────────────┘
                                                                                  ▼
  DELIVERED ◀── ON_THE_WAY ◀── PICKED_UP ◀── RIDER_ASSIGNED ◀─────────────────────┘
     ▲                              │
     └──────────────────────────────┘ (direct PICKED_UP -> DELIVERED permitted)
```

*(Note: `CREATED`, `PAYMENT_PENDING`, `CONFIRMED`, `PREPARING`, `DISPATCHING`, `RIDER_ASSIGNED`, and `ON_THE_WAY` are supported alongside the core challenge path `PLACED → ACCEPTED → READY → PICKED_UP → DELIVERED`.)*

- **Idempotent Creation (`POST /api/orders`)**: Locks `(scope, idempotency_key)` in `idempotency_records` with `FOR UPDATE`. Matching SHA-256 request hashes replay the exact `201` `{ id, status, total, idempotentReplay: true }` payload; differing payloads with the same key throw `409 IDEMPOTENCY_KEY_CONFLICT`.
- **Server-Verified Totals**: Dish unit prices and customization add-ons (`opt.label ?? opt.name`) are loaded from `menu_items` inside the transaction; client-supplied price deltas on `menuItemId` items are ignored.
- **Pre-Payment Guard**: `transitionOrderStatus()` blocks non-admin transitions to `ACCEPTED`, `PREPARING`, `READY`, and `DISPATCHING` until `payment_status = 'PAID'` (`409 PAYMENT_REQUIRED`).
- **Cancellation Rules**: Customers may only cancel while status is in `PLACED`, `CREATED`, `PAYMENT_PENDING`, or `CONFIRMED` (`409 CANCELLATION_NOT_ALLOWED` afterward). Cancelling atomically cancels `PENDING` offers and decrements `active_order_count` if a rider was assigned.

---

## 5. High-Frequency Rider Telemetry & Offline Detection (M3)

`POST /api/riders/:id/location` scales 5-second location pings cleanly:
1. Validates coordinates (`lat`/`lng` or `latitude`/`longitude`) and updates Redis `GEOADD riders:geo` and `rider:heartbeat:<id>` (`EX RIDER_STALE_LOCATION_SECONDS * 2`, i.e., `120s` default) immediately.
2. Publishes `RIDER_LOCATION_UPDATED` to Redis Pub/Sub (`ops:events` and `order:events:<orderId>` for any active assigned orders) so live maps update within milliseconds even when DB writes are skipped.
3. **Write-Amplification Throttling**:
   - **History table (`rider_locations`)**: Gated by Redis `SET rider:loc_hist:<id> 1 EX 30 NX` (at most 1 history insert every `30s` per rider).
   - **Current coordinate sync (`riders`)**: Skipped for stationary pings (`|Δlat| < 0.0002` and `|Δlng| < 0.0002`, ~22 m) while `rider:db_sync:<id>` (`EX 15 NX`) is held and rider status is not `OFFLINE`.
4. **Silent Rider Offline Sweep**: Every `10s`, `markSilentRidersOffline()` marks idle riders (`active_order_count = 0` and `status IN ('ONLINE', 'BUSY')`) whose `last_location_at < NOW() - 60 seconds` as `OFFLINE` and evicts them from `riders:geo` via `ZREM`. *(Riders currently carrying active orders remain trackable and flagged via stale-GPS alerts rather than being dropped mid-delivery.)*

---

## 6. Asynchronous Dispatch, Concurrency & Self-Recovery (M4)

Dispatch **never executes synchronously inside an HTTP request**:
1. **Transactional Outbox (`outbox_events`)**: Transitioning an unassigned order to `READY` / `DISPATCHING` inserts a `DISPATCH_REQUESTED` event into `outbox_events` in the same DB transaction. `processOutboxBatch()` claims pending rows with `FOR UPDATE SKIP LOCKED`, enqueues jobs into BullMQ queue **`tomato-dispatch`** (`jobId: dispatch-<orderId>-<outboxId>`), and marks rows `PUBLISHED` (retrying `FAILED` rows after `5s`).
2. **Candidate Scoring (`findRankedCandidates`)**: Queries Redis `GEOSEARCH riders:geo` within `DISPATCH_SEARCH_RADIUS_KM` (`8 km`, expanding to `1.5×` during surge), filters in PostgreSQL (`status = 'ONLINE'`, fresh GPS within `60s`, `(active_order_count + unexpired PENDING offers) < capacity`, excluding riders who previously rejected/expired on the order), and scores:
   - **55%** proximity (`max(0, 1 - distanceKm / radiusKm) * 55`)
   - **25%** spare capacity (`((capacity - active_order_count) / capacity) * 25`)
   - **20%** rider rating (`(rating / 5) * 20`)
   - **+8 surge batching bonus** when unassigned `READY`/`DISPATCHING` orders exceed available online riders and candidate has an open batch slot (`0 < active_order_count < capacity`).
3. **Race-Safe Database Guarantees**:
   - `uq_dispatch_one_pending_per_order`: Partial unique index (`WHERE status = 'PENDING'`) prevents two concurrent offers for one order.
   - `uq_dispatch_one_accepted_per_order` & `uq_dispatch_active_order_rider`: Partial unique indexes guarantee an order can have at most one `ACCEPTED` offer.
   - `chk_rider_capacity_bounds`: Table `CHECK` constraint enforces `active_order_count >= 0 AND active_order_count <= capacity`.
   - **`acceptOfferAtomic()`**: Locks `dispatch_offers`, `orders`, and `riders` rows via `FOR UPDATE`, validates `expires_at <= NOW()` against PostgreSQL time (`410 OFFER_EXPIRED`), checks rider status/capacity and order assignment (`409`), atomically increments `active_order_count`, transitions `orders.status = 'RIDER_ASSIGNED'`, and cancels competing pending offers.
4. **30-Second Expiry & Auto-Reassignment**: Every `OFFER_CREATED` outbox event schedules a delayed BullMQ job in **`tomato-offer-expiry`** (`delay: DISPATCH_OFFER_TTL_SECONDS * 1000`, `30,000 ms`), backed by `sweepExpiredOffers()` every `3s` in `worker.ts`. Expired or rejected offers emit a fresh `DISPATCH_REQUESTED` outbox event to offer the next eligible candidate.

---

## 7. Real-Time SSE Tracking & Delay Risk Classification (M5 & M7)

- **Streaming (`src/routes/tracking.routes.ts`)**: `GET /api/orders/:id/track` (customer/restaurant/rider/admin authorized, also supports `?format=json`) and `GET /api/ops/stream` (`ADMIN`) duplicate a dedicated Redis subscriber (`redisSub.duplicate()`), subscribe before flushing the initial `snapshot` (`X-Accel-Buffering: no`, `retry: 3000`), emit `: keepalive` comments every `15s`, and unsubscribe/quit cleanly on `req.close`.
- **ETA & Heuristic Delay Classification (`src/services/eta-risk.service.ts`)**: `computeOrderEtaAndRisk()` calculates remaining Haversine distance (`rider -> restaurant -> delivery` when `RIDER_ASSIGNED`; `rider -> delivery` once `PICKED_UP` / `ON_THE_WAY`) and classifies live order state into `delayCategory` (`ON_TRACK`, `PREP_DELAY`, `DISPATCH_DELAY`, `RIDER_OFFLINE`, `STALE_GPS`, `ETA_OVERRUN`, `ORDER_AGING`) with explicit `evidence[]` and a non-ML heuristic disclaimer.

---

## 8. Signed Payment Webhooks & Media Upload Security (M6)

- **Payment Webhooks (`POST /api/payments/webhook`)**: Global `express.json` captures `req.rawBody`. `verifyWebhookSignature()` checks `X-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<rawBody>")>` with `crypto.timingSafeEqual`, enforces `PAYMENT_WEBHOOK_TOLERANCE_SEC` (`300s`), deduplicates `webhook_id` via unique constraint on `payment_webhooks`, rejects `amount !== order.total_cents` (`400 PAYMENT_AMOUNT_MISMATCH`), and atomically marks `payment_status = 'PAID'` and `CONFIRMED`.
- **Media Upload (`POST /api/media/upload`)**: Authenticated (`RESTAURANT`, `ADMIN`) upload mounted with an isolated `8mb` Express JSON limit, verifying decoded binary size (`<= 5 MB`) and PNG/JPEG/WEBP file magic bytes before uploading to Cloudinary with UUID-scoped `publicId` (`overwrite: false`, `f_auto,q_auto` delivery) and Pino secret redaction.

---

## 9. Tool-Grounded AI Operations & Customer Support (M7)

`POST /api/support/ask` (`src/services/ai-support.service.ts`) extracts order UUIDs/`#numbers` or context `orderId`/`restaurantId` and invokes strictly authorized backend lookups (`lookupOrderTool`, `findRankedCandidates`, `getActiveOrdersRiskAssessments`, `getOpsSummary`):
- Cross-actor queries return `403 FORBIDDEN`.
- Unresolved order references return `orderNotFound` / `noOrdersForCustomer` explicitly rather than guessing statuses or ETAs.
- When `OPENAI_API_KEY` is unset, `AI_PROVIDER=deterministic`, or the OpenAI HTTP call fails, `answerSupportQuestion()` returns `provider: "deterministic-fallback"` built strictly from verified DB/GEO tool output.

---

## 10. Engineering Trade-Offs & Failure Recovery

| Design Choice | Trade-off | Failure Recovery Behavior |
| :--- | :--- | :--- |
| **Transactional Outbox (`300ms` poll) vs. direct BullMQ enqueue in HTTP** | Adds up to ~300 ms relay latency after `READY`. | Guarantees dispatch is never lost if Redis crashes right after Postgres commits; `FAILED` outbox rows retry every `5s`. |
| **Postgres `NOW()` expiry + `3s` DB sweeper alongside BullMQ delay queue** | Light periodic indexed `dispatch_offers` query every 3 s. | Even if Redis restarts or loses delayed `tomato-offer-expiry` jobs, expired offers still recover within 3 s and late accepts are rejected (`410`). |
| **Redis GEO primary search + Postgres spatial fallback** | Slightly slower fallback SQL query during Redis outage. | Dispatch continues functioning cleanly (`catch` logs warning and falls back to PostgreSQL `riders` coordinates). |
| **Per-SSE-client `redisSub.duplicate()` subscription** | Uses 1 Redis Pub/Sub connection per active SSE viewer (scales cleanly to hundreds of streams; large fanout at 10k+ concurrent viewers would later move to 1 shared server multiplexer). | `req.on('close')` clears keepalive timers and calls `unsubscribe()` + `quit()` to prevent connection leaks. |
| **Throttled GPS persistence (`15s` stationary sync / `30s` history)** | Up to 15 s lag in persisted DB `last_lat`/`last_lng` for stationary riders. | Live SSE & Redis `riders:geo` still reflect every 5s ping immediately while cutting DB write load dramatically. |

---

## 11. Implementation Status, Test Verification & Scalability Scope

### Tested & Implemented Behavior vs. Scalability Scope
- **Integration & Concurrency Suite (`backend/tests/`)**:
  - **Last verified run (`npm test`)**: **2 test files passed, 13 / 13 tests passed** (`challenge-completion.integration.test.ts`: 5, `tomato-live.integration.test.ts`: 8), covering M1–M7 auth/RBAC, order idempotency, raw-body webhook HMAC & replay rejection, pre-payment accept locks, 30s DB-clock expiry, concurrent accept races, 60s offline detection, SSE tracking snapshots, AI deterministic fallback, catalog fixture isolation, and media upload validation.
  - **Added on disk (`seed-catalog.test.ts`, awaiting local execution)**: Non-destructive, idempotent `npm run seed:catalog` tests.
- **Synthetic 300-Order / 100-Rider Load Simulation (`npm run sim:load`)**:
  - **Observed local benchmark (`runTag: 1d21360d`)**: Simulated **300 orders** across **100 riders** (`399` total capacity slots): **300 / 300 assigned**, **43** rejection reassignments, **13** timeout reassignments, **0** failures, **0** double assignments, **0** capacity overflows, **0** straggling pending offers, **99** remaining slots in **2,360 ms**.
  - **Scope Note**: This is a controlled local concurrency/correctness benchmark against Postgres + Redis, **not** a 50,000-order/day distributed production benchmark.
- **Proposed Future Scale-Out Path (Not Yet Implemented)**:
  - Multiplexed Node SSE event bus (replacing per-client `redisSub.duplicate()`), connection pooler (PgBouncer), Redis Cluster/Sentinel with regional `riders:geo` sharding by `city`, and distributed worker auto-scaling with `RUN_EMBEDDED_WORKER=false`.

---

## 12. Deployment Configuration Summary

- **Render Blueprint (`render.yaml`)**: Defines `tomato-live-api` (`npm run migrate && npm start`, `RUN_EMBEDDED_WORKER: "false"`), `tomato-live-worker` (`npm run start:worker`), `tomato-live-web` (static `dist`), `tomato-live-redis` (`maxmemoryPolicy: noeviction`, `ipAllowList: []`), and `tomato-live-db`. Note: Render's Free tier supports web, static, Postgres, and Redis/Key Value services, whereas `type: worker` requires a paid plan (single-instance free-tier deployments run with `RUN_EMBEDDED_WORKER=true`).
- **Vercel Frontend (`frontend/vercel.json`)**: Configures SPA rewrites (`/(.*) -> /index.html`) for client-side routing while `VITE_API_BASE_URL` points to the backend origin configured in `CORS_ORIGIN`.
- **Additive Production Catalog Seed (`npm run seed:catalog`)**: Idempotently ensures the 24 curated `INDIA_DEMO_RESTAURANTS` and 168 `menu_items` (`is_public_catalog = TRUE`) exist without overwriting existing users or deleting custom records.
