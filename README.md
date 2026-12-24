# 🍅 Tomato Live
### Intelligent Food Dispatch & Real-Time Delivery Platform

Tomato Live is a real-time food delivery and logistics platform designed to make order management, rider assignment, and delivery tracking smarter and more reliable.

Built with a modern full-stack architecture, it combines asynchronous order dispatch, live rider tracking, secure payments, and AI-powered customer support.

## ✨ Key Features

- 📦 **Smart Order Management** – Secure order creation, lifecycle management, and idempotency.
- 🚴 **Intelligent Rider Dispatch** – Automatically assigns nearby eligible riders using location and capacity.
- ⚡ **Background Processing** – Event-driven dispatch powered by BullMQ and Redis.
- 📍 **Live Delivery Tracking** – Real-time rider location, delivery ETA, and status updates using SSE.
- 🔐 **Secure Authentication** – JWT-based authentication and role-based access control.
- 💳 **Payment Verification** – Signed payment webhooks with replay protection and duplicate-event handling.
- 🤖 **AI-Powered Support** – Order-aware assistance with a reliable deterministic fallback.
- 📊 **Scalable Architecture** – PostgreSQL, Redis GEO, and concurrency-safe assignment.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, Leaflet |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL |
| Caching & Location | Redis GEO |
| Background Jobs | BullMQ |
| Real-Time Updates | Server-Sent Events (SSE) |
| API Documentation | Swagger / OpenAPI |
| AI Integration | OpenAI API |

## 🏗️ Architecture

```text
                React Frontend
                      |
                      v
              Express API Server
                      |
          +-----------+-----------+
          |           |           |
       PostgreSQL   Redis GEO   SSE
          |           |
          +-----+-----+
                |
          Transactional
              Outbox
                |
                v
          Background Worker
                |
             BullMQ
                |
         Rider Dispatch
                |
         Live Order Updates
```

## 🔑 Core Engineering Highlights

- **Concurrency Safety:** Atomic rider capacity reservation and database constraints prevent duplicate assignments and over-capacity.
- **Reliable Dispatch:** Transactional outbox and background workers keep dispatch processing outside HTTP requests.
- **Rider Availability:** GPS heartbeats detect inactive riders and update their availability.
- **Offer Expiration:** Rider offers expire automatically after 30 seconds and can be reassigned.
- **Live ETA:** Tracking updates reflect rider movement and remaining delivery distance.
- **Payment Security:** Raw-body HMAC verification, timestamp validation, and webhook deduplication.
- **Grounded AI Responses:** Customer support uses actual order and delivery data instead of inventing information.

## 🚀 Getting Started

### Prerequisites

- Node.js
- PostgreSQL 16
- Redis 7
- npm

### 1. Clone the Repository

```bash
git clone https://github.com/madupojumounika/tomato-live.git
cd tomato-live
```

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Configure the required database, Redis, authentication, and other environment variables.

### 3. Start PostgreSQL and Redis

If using Docker Compose:

```bash
docker compose up -d postgres redis
```

### 4. Start the Backend

```bash
cd backend
npm install
npm run migrate
npm run seed
npm run dev
```

### 5. Start the Background Worker

In a separate terminal:

```bash
cd backend
npm run dev:worker
```

### 6. Start the Frontend

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

## 🧪 Testing

Run the backend checks:

```bash
cd backend
npm run typecheck
npm test
npm run sim:load
```

Build the frontend:

```bash
cd frontend
npm run build
```

The load simulation exercises concurrent order dispatch with 300 orders and 100 riders.

## 📚 API Documentation

Swagger documentation is available at:

```text
http://localhost:4000/docs
```

OpenAPI specification:

```text
http://localhost:4000/docs/openapi.json
```

### Main API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/orders` | Create an order |
| GET | `/api/orders/:id` | Get order details |
| POST | `/api/orders/:id/status` | Update order status |
| POST | `/api/riders/:id/location` | Update rider location |
| GET | `/api/riders/:id/offers` | Get rider offers |
| POST | `/api/riders/:id/offers/:offerId/accept` | Accept an offer |
| GET | `/api/orders/:id/track` | Track delivery in real time |
| POST | `/api/payments/webhook` | Verify payment events |
| POST | `/api/support/ask` | Ask AI-powered support |

## ☁️ Deployment

The project includes a Render Blueprint configuration for deploying:

- Backend API
- Background worker
- PostgreSQL database
- Redis instance
- Web frontend

The frontend can also be deployed separately on Vercel.

Production deployment requires configuring environment variables and service connections securely.

## 🔒 Security

- JWT authentication and role-based authorization.
- Request validation and rate limiting.
- Secure payment webhook verification.
- Protected environment variables.
- Ownership checks for customer, restaurant, and rider operations.
- Atomic database operations for dispatch safety.

---

⭐ If you find this project interesting, consider giving it a star!