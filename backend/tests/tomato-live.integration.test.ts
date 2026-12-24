import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { INDIA_DEMO_RESTAURANTS } from '../src/db/india-catalog-data.js';
import { runMigrations } from '../src/db/migrate.js';
import { pool, query } from '../src/db/pool.js';
import { redis, redisPub, redisSub } from '../src/db/redis.js';
import {
  acceptOfferAtomic,
  dispatchOrder,
  markSilentRidersOffline,
  sweepExpiredOffers
} from '../src/services/dispatch.service.js';

const app = createApp();

function signChallengeWebhook(
  body: Record<string, unknown>,
  secret = env.PAYMENT_WEBHOOK_SECRET,
  timestampSec = Math.floor(Date.now() / 1000)
): { raw: string; signatureHeader: string } {
  const raw = JSON.stringify(body);
  const v1 = crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${raw}`)
    .digest('hex');
  return { raw, signatureHeader: `t=${timestampSec},v1=${v1}` };
}

describe('Tomato Live Core Integration, Challenge Contract & Concurrency Tests', () => {
  let customerToken = '';
  let otherCustomerToken = '';
  let restaurantToken = '';
  let restaurantId = '';
  let rider1Id = '';
  let rider1Token = '';
  let rider2Id = '';
  let rider2Token = '';

  beforeAll(async () => {
    await runMigrations();

    const actorsRes = await request(app)
      .post('/api/eval/actors')
      .send({
        riders: 2,
        restaurants: 1,
        customers: 2,
        near: { lat: 12.9716, lng: 77.5946 },
        rider_capacity: 1
      });

    expect(actorsRes.status).toBe(201);
    expect(actorsRes.body.riders).toHaveLength(2);
    expect(actorsRes.body.restaurants).toHaveLength(1);
    expect(actorsRes.body.customers).toHaveLength(2);
    expect(actorsRes.body.riders[0].capacity).toBe(1);

    customerToken = actorsRes.body.customers[0].token;
    otherCustomerToken = actorsRes.body.customers[1].token;
    restaurantId = actorsRes.body.restaurants[0].id;
    restaurantToken = actorsRes.body.restaurants[0].token;
    rider1Id = actorsRes.body.riders[0].id;
    rider1Token = actorsRes.body.riders[0].token;
    rider2Id = actorsRes.body.riders[1].id;
    rider2Token = actorsRes.body.riders[1].token;
  });

  afterAll(async () => {
    await Promise.allSettled([redis.quit(), redisPub.quit(), redisSub.quit(), pool.end()]);
  });

  it('exposes /health and /docs OpenAPI spec', async () => {
    const [healthRes, docsRes] = await Promise.all([
      request(app).get('/health'),
      request(app).get('/docs/openapi.json')
    ]);
    expect(healthRes.status).toBe(200);
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.paths['/api/orders']).toBeDefined();
  });

  it('enforces idempotent order creation, returns id/status/total, and rejects mismatched replay', async () => {
    const key = `idem-${Date.now()}`;
    const payload = {
      restaurant_id: restaurantId,
      items: [{ name: 'Test Pizza', qty: 2, price: 250 }],
      delivery_address: '101 Test Lane',
      delivery_lat: 12.98,
      delivery_lng: 77.6
    };

    const first = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', key)
      .send(payload);
    expect(first.status).toBe(201);
    expect(first.body.id).toBeDefined();
    expect(first.body.status).toBe('PLACED');
    expect(typeof first.body.total).toBe('number');
    expect(first.body.idempotentReplay).toBe(false);

    const replay = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', key)
      .send(payload);
    expect(replay.status).toBe(201);
    expect(replay.body.idempotentReplay).toBe(true);
    expect(replay.body.id).toBe(first.body.id);

    const conflict = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', key)
      .send({ ...payload, delivery_address: 'Different Address' });
    expect(conflict.status).toBe(409);
  });

  it('verifies X-Signature webhook on raw body, deduplicates id, and blocks pre-payment accept', async () => {
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId,
        items: [{ name: 'Webhook Burger', quantity: 1, unitPriceCents: 20000 }],
        deliveryAddress: '202 Webhook Rd',
        deliveryLat: 12.981,
        deliveryLng: 77.601
      });
    const orderId = orderRes.body.id as string;
    const orderTotal = Number(orderRes.body.total);

    const prePayAccept = await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ status: 'ACCEPTED' });
    expect(prePayAccept.status).toBe(409);

    const forged = await request(app)
      .post('/api/payments/webhook')
      .set('X-Signature', `t=${Math.floor(Date.now() / 1000)},v1=deadbeef`)
      .send({
        id: `evt-bad-${Date.now()}`,
        type: 'payment.succeeded',
        data: { order_id: orderId, amount: orderTotal }
      });
    expect(forged.status).toBe(401);

    const webhookPayload = {
      id: `evt-ok-${Date.now()}`,
      type: 'payment.succeeded',
      data: { order_id: orderId, amount: orderTotal }
    };
    const signed = signChallengeWebhook(webhookPayload);

    const ok1 = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', signed.signatureHeader)
      .send(signed.raw);
    expect(ok1.status).toBe(200);
    expect(ok1.body.duplicate).toBe(false);
    expect(ok1.body.paymentStatus).toBe('PAID');

    const ok2 = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', signed.signatureHeader)
      .send(signed.raw);
    expect(ok2.status).toBe(200);
    expect(ok2.body.duplicate).toBe(true);
  });

  it('enforces state machine, returns {offers:[{offer_id, order_id}]}, expires offers, handles concurrent accept, and detects silent riders', async () => {
    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        restaurantId,
        items: [{ name: 'Dispatch Biryani', quantity: 1, unitPriceCents: 35000 }],
        deliveryAddress: '303 Concurrency Ave',
        deliveryLat: 12.982,
        deliveryLng: 77.602
      });
    const orderId = createRes.body.id as string;

    await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .expect(403);

    await request(app)
      .get(`/api/orders/${orderId}/track?format=json`)
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .expect(403);

    const wh = {
      id: `evt-disp-${Date.now()}`,
      type: 'payment.succeeded',
      data: { order_id: orderId, amount: Number(createRes.body.total) }
    };
    const signed = signChallengeWebhook(wh);
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Signature', signed.signatureHeader)
      .send(signed.raw)
      .expect(200);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ status: 'DELIVERED' })
      .expect(403);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ status: 'READY' })
      .expect(409);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ status: 'ACCEPTED' })
      .expect(200);

    const readyRes = await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ status: 'READY' })
      .expect(200);
    expect(readyRes.body.status).toBe('READY');

    await request(app)
      .post(`/api/riders/${rider1Id}/location`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ lat: 12.9716, lng: 77.5946 })
      .expect(200);
    await request(app)
      .post(`/api/riders/${rider2Id}/location`)
      .set('Authorization', `Bearer ${rider2Token}`)
      .send({ lat: 12.973, lng: 77.596 })
      .expect(200);

    const dispatch1 = await dispatchOrder(orderId, 1);
    expect(dispatch1.offered).toBe(true);
    expect(dispatch1.riderId).toBe(rider1Id);

    const offersRes = await request(app)
      .get(`/api/riders/${rider1Id}/offers`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .expect(200);
    expect(offersRes.body.offers[0].offer_id).toBe(dispatch1.offerId);
    expect(offersRes.body.offers[0].order_id).toBe(orderId);

    await query(
      `UPDATE dispatch_offers SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`,
      [dispatch1.offerId]
    );

    await request(app)
      .post(`/api/riders/${rider1Id}/offers/${dispatch1.offerId}/accept`)
      .set('Authorization', `Bearer ${rider1Token}`)
      .expect(410);

    await sweepExpiredOffers();
    const dispatch2 = await dispatchOrder(orderId, 2);
    expect(dispatch2.offered).toBe(true);
    expect(dispatch2.riderId).toBe(rider2Id);

    const raceResults = await Promise.allSettled([
      acceptOfferAtomic(rider2Id, dispatch2.offerId!),
      acceptOfferAtomic(rider2Id, dispatch2.offerId!),
      acceptOfferAtomic(rider2Id, dispatch2.offerId!)
    ]);
    expect(raceResults.filter((r) => r.status === 'fulfilled')).toHaveLength(1);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${rider2Token}`)
      .send({ status: 'PICKED_UP' })
      .expect(200);

    await request(app)
      .post(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${rider2Token}`)
      .send({ status: 'DELIVERED' })
      .expect(200);

    await query(
      `UPDATE riders SET last_location_at = NOW() - INTERVAL '65 seconds' WHERE id = $1`,
      [rider1Id]
    );
    const offlined = await markSilentRidersOffline();
    expect(offlined).toBeGreaterThanOrEqual(1);

    const trackRes = await request(app)
      .get(`/api/orders/${orderId}/track?format=json`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(trackRes.body.tracking.status).toBe('DELIVERED');

    const supportRes = await request(app)
      .post('/api/support/ask')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ question: `Where is order ${orderId}?` })
      .expect(200);
    expect(supportRes.body.toolsUsed).toContain('lookupOrderTool');
  });

  it('prevents concurrent dispatch dogpiling and recovers via reassignment when a rider hits capacity', async () => {
    const setupRes = await request(app)
      .post('/api/eval/actors')
      .send({
        riders: 2,
        restaurants: 1,
        customers: 1,
        near: { lat: 13.05, lng: 77.65 },
        rider_capacity: 1
      })
      .expect(201);

    const custToken = setupRes.body.customers[0].token as string;
    const restId = setupRes.body.restaurants[0].id as string;
    const restToken = setupRes.body.restaurants[0].token as string;
    const rA = setupRes.body.riders[0].id as string;
    const rB = setupRes.body.riders[1].id as string;

    const createReadyOrder = async () => {
      const oRes = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${custToken}`)
        .send({
          restaurantId: restId,
          items: [{ name: 'Race Meal', quantity: 1, unitPriceCents: 20000 }],
          deliveryAddress: 'Parallel Ave',
          deliveryLat: 13.055,
          deliveryLng: 77.655
        })
        .expect(201);
      const oid = oRes.body.id as string;
      const wh = { id: `evt-race-${oid}`, type: 'payment.succeeded', data: { order_id: oid, amount: Number(oRes.body.total) } };
      const signed = signChallengeWebhook(wh);
      await request(app)
        .post('/api/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Signature', signed.signatureHeader)
        .send(signed.raw)
        .expect(200);
      await request(app)
        .post(`/api/orders/${oid}/status`)
        .set('Authorization', `Bearer ${restToken}`)
        .send({ status: 'ACCEPTED' })
        .expect(200);
      await request(app)
        .post(`/api/orders/${oid}/status`)
        .set('Authorization', `Bearer ${restToken}`)
        .send({ status: 'READY' })
        .expect(200);
      return oid;
    };

    const [o1, o2] = await Promise.all([createReadyOrder(), createReadyOrder()]);

    const [d1, d2] = await Promise.all([dispatchOrder(o1, 1), dispatchOrder(o2, 1)]);
    expect(d1.offered).toBe(true);
    expect(d2.offered).toBe(true);
    expect(d1.riderId).not.toBe(d2.riderId);
    expect([rA, rB]).toContain(d1.riderId);
    expect([rA, rB]).toContain(d2.riderId);

    await Promise.all([
      acceptOfferAtomic(d1.riderId!, d1.offerId!),
      acceptOfferAtomic(d2.riderId!, d2.offerId!)
    ]);

    const { rows } = await query<{ active_order_count: number; capacity: number }>(
      'SELECT active_order_count, capacity FROM riders WHERE id = ANY($1::uuid[])',
      [[rA, rB]]
    );
    for (const r of rows) {
      expect(r.active_order_count).toBeLessThanOrEqual(r.capacity);
    }
  });

  it('excludes Eval Kitchen fixtures from public catalog and computes customization & restaurant delivery fee accurately', async () => {
    const publicRes = await request(app).get('/api/restaurants').expect(200);
    const publicNames = (publicRes.body.restaurants as Array<{ name: string }>).map((r) => r.name);
    expect(publicNames.some((n) => n.startsWith('Eval Kitchen'))).toBe(false);

    const withFixturesRes = await request(app)
      .get('/api/restaurants?includeFixtures=true')
      .expect(200);
    const allIds = (withFixturesRes.body.restaurants as Array<{ id: string }>).map((r) => r.id);
    expect(allIds).toContain(restaurantId);

    const citiesRes = await request(app).get('/api/restaurants/meta/cities').expect(200);
    expect(Array.isArray(citiesRes.body.cities)).toBe(true);
    const blrRes = await request(app).get('/api/restaurants?city=Bengaluru').expect(200);
    for (const r of blrRes.body.restaurants as Array<{ city: string }>) {
      expect(r.city).toBe('Bengaluru');
    }

    await query('UPDATE restaurants SET delivery_fee_cents = 2500 WHERE id = $1', [restaurantId]);
    const itemRes = await query<{ id: string }>(
      `INSERT INTO menu_items (
        restaurant_id, name, description, category, price_cents, is_available, prep_minutes, is_veg, customizations
      ) VALUES ($1, 'Custom Test Biryani', 'Layered basmati test dish', 'Biryani', 32000, TRUE, 15, FALSE, $2::jsonb)
      RETURNING id`,
      [
        restaurantId,
        JSON.stringify([
          {
            group: 'Portion Size',
            required: true,
            options: [
              { label: 'Regular', priceDeltaCents: 0 },
              { label: 'Royal Jumbo', priceDeltaCents: 8000 }
            ]
          }
        ])
      ]
    );
    const menuItemId = itemRes.rows[0].id;

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', `custom-test-${Date.now()}`)
      .send({
        restaurantId,
        items: [
          {
            menuItemId,
            quantity: 2,
            customizations: [{ group: 'Portion Size', option: 'Royal Jumbo', priceDeltaCents: 99999 }]
          }
        ],
        deliveryAddress: 'Customization Test Lane',
        deliveryLat: 12.975,
        deliveryLng: 77.599
      })
      .expect(201);

    expect(orderRes.body.total).toBe(82500);

    const oiRes = await query<{
      unit_price_cents: number;
      customizations: Array<{ group: string; option: string; priceDeltaCents: number }>;
    }>('SELECT unit_price_cents, customizations FROM order_items WHERE order_id = $1', [
      orderRes.body.id
    ]);
    expect(oiRes.rows[0].unit_price_cents).toBe(40000);
    expect(oiRes.rows[0].customizations).toEqual([
      { group: 'Portion Size', option: 'Royal Jumbo', priceDeltaCents: 8000 }
    ]);
  });

  it('maintains zero duplicate restaurant names, dish names, or image URLs and zero .svg references in catalog data', () => {
    const restaurantIds = new Set<string>();
    const restaurantNames = new Set<string>();
    const dishIds = new Set<string>();
    const dishNames = new Set<string>();
    const imageUrls = new Set<string>();

    for (const r of INDIA_DEMO_RESTAURANTS) {
      expect(restaurantIds.has(r.id)).toBe(false);
      restaurantIds.add(r.id);

      const rNameKey = r.name.trim().toLowerCase();
      expect(restaurantNames.has(rNameKey)).toBe(false);
      restaurantNames.add(rNameKey);

      expect(r.coverImageUrl.toLowerCase().endsWith('.svg')).toBe(false);
      expect(r.logoUrl.toLowerCase().endsWith('.svg')).toBe(false);
      expect(imageUrls.has(r.coverImageUrl)).toBe(false);
      imageUrls.add(r.coverImageUrl);

      for (const item of r.items) {
        expect(dishIds.has(item.id)).toBe(false);
        dishIds.add(item.id);

        const dNameKey = item.name.trim().toLowerCase();
        expect(dishNames.has(dNameKey)).toBe(false);
        dishNames.add(dNameKey);

        expect(item.imageUrl.toLowerCase().endsWith('.svg')).toBe(false);
        expect(imageUrls.has(item.imageUrl)).toBe(false);
        imageUrls.add(item.imageUrl);
      }
    }

    expect(INDIA_DEMO_RESTAURANTS.length).toBe(24);
    expect(dishIds.size).toBe(168);
    expect(imageUrls.size).toBe(192);
  });

  it('enforces auth, RBAC, SVG/magic-byte rejection, and 5MB size bounds on POST /api/media/upload', async () => {
    await request(app)
      .post('/api/media/upload')
      .send({ dataUri: 'data:image/png;base64,iVBORw0KGgo=' })
      .expect(401);

    await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ dataUri: 'data:image/png;base64,iVBORw0KGgo=' })
      .expect(403);

    await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${rider1Token}`)
      .send({ dataUri: 'data:image/png;base64,iVBORw0KGgo=' })
      .expect(403);

    const svgBase64 = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
    const svgRes = await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ dataUri: `data:image/svg+xml;base64,${svgBase64}`, category: 'dishes' })
      .expect(400);
    expect(svgRes.body.error.code).toBe('VALIDATION_ERROR');

    const fakePng = Buffer.from('not-a-real-png-binary').toString('base64');
    const spoofRes = await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ dataUri: `data:image/png;base64,${fakePng}`, category: 'dishes' })
      .expect(400);
    expect(spoofRes.body.error.code).toBe('INVALID_IMAGE_SIGNATURE');

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const oversized = Buffer.concat([pngHeader, Buffer.alloc(5 * 1024 * 1024 + 64)]).toString('base64');
    const oversizeRes = await request(app)
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${restaurantToken}`)
      .send({ dataUri: `data:image/png;base64,${oversized}`, category: 'dishes' })
      .expect(413);
    expect(oversizeRes.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
