export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Tomato Live Dispatch & Tracking API',
    version: '1.0.0',
    description:
      'Intelligent food-order dispatch, concurrency-safe rider assignment, raw-body signed payment webhooks, Redis GEO discovery, BullMQ outbox dispatch, SSE live tracking, and tool-grounded AI support.'
  },
  servers: [{ url: '/', description: 'Current server' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    }
  },
  paths: {
    '/health': {
      get: {
        summary: 'Service health check (PostgreSQL & Redis)',
        responses: { '200': { description: 'Healthy' }, '503': { description: 'Degraded' } }
      }
    },
    '/api/auth/register': {
      post: {
        summary: 'Register a new Customer, Restaurant, or Rider account',
        responses: { '201': { description: 'Account created with JWT' } }
      }
    },
    '/api/auth/login': {
      post: {
        summary: 'Authenticate and obtain a JWT token',
        responses: { '200': { description: 'Authenticated' } }
      }
    },
    '/api/eval/actors': {
      post: {
        summary: 'Provision evaluator test actors (customer, restaurant, rider, admin)',
        responses: { '201': { description: 'Actors provisioned with IDs and JWT tokens' } }
      }
    },
    '/api/orders': {
      post: {
        summary: 'Create a new order idempotently (uses Idempotency-Key header)',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: false,
            schema: { type: 'string' }
          }
        ],
        responses: {
          '201': { description: 'Order created' },
          '409': { description: 'Idempotency conflict' }
        }
      },
      get: {
        summary: 'List orders scoped to authenticated user role',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Orders list' } }
      }
    },
    '/api/orders/{id}': {
      get: {
        summary: 'Get order details, items, timeline, and dispatch offers',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Order details' }, '403': { description: 'Forbidden' } }
      }
    },
    '/api/orders/{id}/status': {
      post: {
        summary: 'Transition order status through validated state machine & RBAC',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Status updated' }, '409': { description: 'Invalid transition' } }
      }
    },
    '/api/orders/{id}/track': {
      get: {
        summary: 'Authenticated SSE live tracking stream (or ?format=json snapshot)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'text/event-stream or tracking JSON snapshot' } }
      }
    },
    '/api/payments/webhook': {
      post: {
        summary: 'Signed payment webhook (HMAC-SHA256 over raw body, idempotent)',
        responses: { '200': { description: 'Webhook processed' }, '401': { description: 'Invalid signature' } }
      }
    },
    '/api/riders/{id}/location': {
      post: {
        summary: 'Update rider live coordinates (PostgreSQL + Redis GEO + SSE broadcast)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Location updated' } }
      }
    },
    '/api/riders/{id}/offers': {
      get: {
        summary: 'Fetch active pending and historical dispatch offers for a rider',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Offers list' } }
      }
    },
    '/api/riders/{id}/offers/{offerId}/accept': {
      post: {
        summary: 'Race-condition-safe atomic offer acceptance and rider capacity reservation',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'offerId', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          '200': { description: 'Offer accepted and order assigned' },
          '409': { description: 'Capacity exceeded or order already assigned' },
          '410': { description: 'Offer expired' }
        }
      }
    },
    '/api/support/ask': {
      post: {
        summary: 'AI operations & customer support assistant backed by real backend tools',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Tool-grounded AI response' } }
      }
    }
  }
};
