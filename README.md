# Tomato Live — Intelligent Food-Order Dispatch & Live-Delivery Platform

Tomato Live is an event-driven food delivery and real-time logistics platform built with **Node.js + Express + TypeScript + PostgreSQL + Redis GEO + BullMQ + Server-Sent Events (SSE) + Swagger/OpenAPI** on the backend and **React + TypeScript + Tailwind CSS + Leaflet** on the frontend.

---

## Architecture Highlights

- **PostgreSQL Source of Truth**: Strict order lifecycle state machine, atomic rider capacity reservation (`CHECK active_order_count >= 0 AND active_order_count <= capacity`), partial unique indexes preventing double offer/order assignment, idempotent order creation (`Idempotency-Key`), and a transactional outbox (`outbox_events`).
- **Async BullMQ Dispatch Engine**: HTTP requests never perform dispatch synchronously. `READY` transitions write to `outbox_events`; the separate background worker (`src/worker.ts`) relays jobs into BullMQ (`dispatch` and `offer-expiry` queues), ranks candidates via Redis `GEOSEARCH` + PostgreSQL eligibility checks, sets a **30-second database-clock offer TTL** (`expires_at <= NOW()`), and automatically reassigns on rejection or expiry.
- **High-Frequency Rider Telemetry (`POST /api/riders/:id/location`)**: Updates Redis GEO, 120s heartbeat TTL, and active order SSE Pub/Sub streams on every 5-second ping while throttling redundant PostgreSQL `rider_locations` history inserts (once per 30s) and stationary DB updates. Riders silent for **60 seconds** are marked `OFFLINE` and evicted from Redis GEO.
- **Signed Raw-Body Payment Webhooks (`POST /api/payments/webhook`)**: Verifies `X-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>` with timing-safe comparison, timestamp replay window validation, exact order total (`amount`) verification, and strict `webhook_id` deduplication. Orders cannot transition to `ACCEPTED`/`PREPARING` before payment succeeds.
- **Authenticated SSE Live Tracking (`GET /api/orders/:id/track`)**: Streams initial snapshots, live rider GPS coordinates, dynamic ETA/remaining-distance updates, predictive delay risk classification (`delayCategory` / `delayReasons`), and final `DELIVERED` events over `text/event-stream` (`X-Accel-Buffering: no`, `retry: 3000`).
- **Tool-Grounded AI Support (`POST /api/support/ask`)**: Executes authorized PostgreSQL + Redis GEO tools (`lookupOrderTool`, `findRankedCandidates`, `getActiveOrdersRiskAssessments`) and falls back deterministically (`provider: "deterministic-fallback"`) whenever OpenAI is unconfigured or unavailable—never fabricating statuses, locations, or ETAs.

---

## Mandatory API & Evaluator Contract

All challenge endpoints preserve exact schemas and OpenAPI documentation at `GET /docs` (`/docs/openapi.json`):

| Endpoint | Auth / Verification | Purpose & Contract |
| :--- | :--- | :--- |
| `POST /api/orders` | JWT (`CUSTOMER` / `ADMIN`), `Idempotency-Key` | Creates order idempotently (`409` on key reuse with changed payload). Returns `{ id, status, total, order }`. |
| `POST /api/orders/:id/status` | JWT (RBAC + ownership) | Enforces `PLACED → ACCEPTED → READY → PICKED_UP → DELIVERED` (+ cancellation rules); `READY` queues async outbox dispatch. |
| `GET /api/orders/:id` | JWT (owner / assigned rider / admin) | Returns `{ id, status, total, order }` with items, audit timeline, and dispatch offers. |
| `GET /api/orders/:id/track` | JWT via `Authorization: Bearer` or `?token=` | Authenticated SSE (`text/event-stream`) or `?format=json` tracking snapshot with live ETA and delay risk. |
| `POST /api/riders/:id/location` | JWT (owner rider / admin) | Ingests 5s GPS pings into Redis GEO + Pub/Sub SSE broadcast with throttled PostgreSQL persistence. |
| `GET /api/riders/:id/offers` | JWT (owner rider / admin) | Expires overdue pending offers via DB clock and returns `{ offers: [{ offer_id, order_id, ... }] }`. |
| `POST /api/riders/:id/offers/:offerId/accept` | JWT (owner rider / admin) | Atomic transaction (`FOR UPDATE` on offer/order/rider); `410 Gone` if expired, `409 Conflict` if full or already assigned. |
| `POST /api/payments/webhook` | Raw-body HMAC `X-Signature` | Body `{ id, type: "payment.succeeded", data: { order_id, amount } }`; verifies timestamp, amount, and idempotency. |
| `POST /api/support/ask` | JWT (role/owner scoped) | Tool-backed answers for `"Where is my order?"`, `"Why is my order late?"`, and ops delay classification. |
| `POST /api/eval/actors` | Controlled by `ENABLE_EVAL_HOOKS` | Provisions `{ riders: [{ id, token, capacity }], restaurants: [{ id, token }], customers: [{ id, token }] }`. |
| `GET /health` | Public | Verifies PostgreSQL (`SELECT 1`) and Redis (`PING`), returning `200 ok` or `503 degraded`. |

### SSE Tracking Contract (`GET /api/orders/:id/track`)

- **Request**: `Authorization: Bearer <jwt>` (or `?token=<jwt>` for browser `EventSource`). Add `?format=json` for a single JSON snapshot.
- **Response Headers**: `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`.
- **Stream Events**:
  - `retry: 3000` automatic client reconnection interval + `: keepalive` comments every 15s.
  - `event: snapshot` — emitted on subscribe and after every order status or rider location change (`orderId`, `status`, `paymentStatus`, `rider`, `etaMinutes`, `distanceRemainingKm`, `delayRisk: { level, score, delayCategory, delayReasons, evidence }`, `timeline`).
  - `event: update` — raw domain or `RIDER_LOCATION_UPDATED` event envelope published via Redis Pub/Sub.

---

## Local Setup & Commands

1. Copy `.env.example` to `.env` (never commit `.env` with production secrets):
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL 16 and Redis 7 (via Docker Compose or local services):
   ```bash
   docker compose up -d postgres redis
   ```
3. Install dependencies, migrate, and seed:
   ```bash
   cd backend && npm install
   npm run migrate && npm run seed
   ```
4. Run API and background worker in separate processes:
   ```bash
   # Terminal 1 (API server)
   cd backend && npm run dev

   # Terminal 2 (Outbox relay + BullMQ dispatch/expiry + offline detector worker)
   cd backend && npm run dev:worker

   # Terminal 3 (Optional frontend UI)
   cd frontend && npm install && npm run dev
   ```

---

## Testing & 300-Order / 100-Rider Load Simulation

Ensure PostgreSQL and Redis are running before running backend checks:

```bash
# TypeScript verification
cd backend && npm run typecheck

# Integration tests (M1-M7, SSE streaming, webhook verification, dispatch concurrency)
cd backend && npm test

# 300-order / 100-rider concurrency, timeout & rejection load simulation
cd backend && npm run sim:load

# Frontend production build (optional UI)
cd frontend && npm run build
```

---

## Environment Variables & Production Deployment (Render)

Key configuration variables (see `.env.example` for full list):

- `DATABASE_URL` — PostgreSQL connection string.
- `REDIS_URL` — Redis connection string (GEO, BullMQ, Pub/Sub).
- `JWT_SECRET`, `JWT_EXPIRES_IN` — JWT signing configuration.
- `PAYMENT_WEBHOOK_SECRET` — Set to `whsec_aiopen_r2_test` for evaluator challenge webhook signing.
- `PAYMENT_WEBHOOK_TOLERANCE_SEC` — Replay tolerance window in seconds (default `300`).
- `ENABLE_EVAL_HOOKS` — Set to `true` on evaluator deployments to enable `POST /api/eval/actors`.
- `RUN_EMBEDDED_WORKER` — Set to `false` on the API service when running `tomato-live-worker` as a dedicated worker (`npm run start:worker`) so workers run exactly once without duplicate intervals.
- `CORS_ORIGIN` — Comma-separated allowed frontend origins.
- `OPENAI_API_KEY` (optional) & `AI_PROVIDER` — When unset or unreachable, `/api/support/ask` uses the deterministic tool-backed formatter automatically.

Use `render.yaml` as a Render Blueprint to provision `tomato-live-api`, `tomato-live-worker`, `tomato-live-web`, PostgreSQL, and Redis (`maxmemoryPolicy: noeviction` for BullMQ reliability).

---

## Seeded Demo Credentials (Development Only)

All local development demo accounts share the password `Password123!` and use clearly flagged `is_simulated = TRUE` records:
- **Admin**: `admin@tomatolive.dev`
- **Customer**: `customer@tomatolive.dev`
- **Restaurant**: `restaurant@tomatolive.dev`
- **Rider**: `rider@tomatolive.dev`
