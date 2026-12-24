import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INDIA_DEMO_RESTAURANTS, SeedRestaurant } from '../src/db/india-catalog-data.js';
import { runMigrations } from '../src/db/migrate.js';
import { pool, query } from '../src/db/pool.js';
import { CatalogOwnerSpec, seedPublicCatalog, seedPublicCatalogInTx } from '../src/db/seed-catalog.js';

describe('Additive Production Catalog Seeder (seedPublicCatalog)', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('seeds missing catalog on first run, is idempotent on repeated runs, and preserves existing users/restaurants/menus/orders', async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tag = crypto.randomUUID().slice(0, 8);
      const existingOwnerId = crypto.randomUUID();
      const existingOwnerEmail = `existing-owner-${tag}@tomatolive.dev`;
      const existingPasswordHash = '$2b$10$CustomExistingPasswordHashPreservedValue0000000000000';
      const missingOwnerId = crypto.randomUUID();

      await client.query(
        `INSERT INTO users (id, email, password_hash, name, phone, role)
         VALUES ($1, $2, $3, 'Existing Owner Name', '+919900001111', 'RESTAURANT')`,
        [existingOwnerId, existingOwnerEmail, existingPasswordHash]
      );

      const unrelatedCustId = crypto.randomUUID();
      await client.query(
        `INSERT INTO users (id, email, password_hash, name, role)
         VALUES ($1, $2, 'cust-hash', 'Real Customer', 'CUSTOMER')`,
        [unrelatedCustId, `real-cust-${tag}@example.com`]
      );

      const customRestId = crypto.randomUUID();
      await client.query(
        `INSERT INTO restaurants (id, owner_user_id, name, city, address, lat, lng, is_simulated, is_public_catalog)
         VALUES ($1, $2, $3, 'Hyderabad', 'Custom Road', 17.42, 78.44, FALSE, TRUE)`,
        [customRestId, existingOwnerId, `Custom Real Bistro ${tag}`]
      );

      const customDishId = crypto.randomUUID();
      await client.query(
        `INSERT INTO menu_items (id, restaurant_id, name, category, price_cents, prep_minutes)
         VALUES ($1, $2, 'Custom Signature Dish', 'Mains', 45000, 18)`,
        [customDishId, customRestId]
      );

      const hiddenFixtureRestId = crypto.randomUUID();
      await client.query(
        `INSERT INTO restaurants (id, owner_user_id, name, city, address, lat, lng, is_simulated, is_public_catalog)
         VALUES ($1, $2, $3, 'Hyderabad', 'Eval Zone', 17.41, 78.43, TRUE, FALSE)`,
        [hiddenFixtureRestId, existingOwnerId, `Eval Fixture Hidden ${tag}`]
      );

      const existingOrderId = crypto.randomUUID();
      await client.query(
        `INSERT INTO orders (
           id, customer_id, restaurant_id, status, payment_status,
           subtotal_cents, delivery_fee_cents, total_cents, delivery_address, delivery_lat, delivery_lng
         ) VALUES ($1, $2, $3, 'CONFIRMED', 'PAID', 45000, 3500, 48500, 'Customer Addr', 17.43, 78.45)`,
        [existingOrderId, unrelatedCustId, customRestId]
      );

      const syntheticOwnerRefForExistingEmail = crypto.randomUUID();
      const syntheticOwners: Record<string, CatalogOwnerSpec> = {
        [syntheticOwnerRefForExistingEmail]: {
          id: syntheticOwnerRefForExistingEmail,
          email: existingOwnerEmail,
          name: 'Attempted Overwrite Name',
          phone: '+910000000000',
          role: 'RESTAURANT'
        },
        [missingOwnerId]: {
          id: missingOwnerId,
          email: `new-owner-${tag}@tomatolive.dev`,
          name: 'New Partner Owner',
          phone: '+919900002222',
          role: 'RESTAURANT'
        }
      };

      const rest1Id = crypto.randomUUID();
      const rest2Id = crypto.randomUUID();
      const dish1Id = crypto.randomUUID();
      const dish2Id = crypto.randomUUID();
      const dish3Id = crypto.randomUUID();

      const syntheticCatalog: SeedRestaurant[] = [
        {
          id: rest1Id,
          ownerUserId: syntheticOwnerRefForExistingEmail,
          name: `Test Curated Kitchen A ${tag}`,
          city: 'Hyderabad',
          description: 'Desc A',
          cuisine: 'Biryani',
          address: 'Road 1',
          lat: 17.41,
          lng: 78.44,
          avgPrepMinutes: 15,
          rating: 4.8,
          reviewCount: 100,
          operatingHours: '10:00 AM - 11:00 PM',
          minOrderCents: 14900,
          deliveryFeeCents: 2500,
          promoBadge: '20% OFF',
          deliveryTimeLabel: '25-30 min',
          coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-03',
          logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-03',
          items: [
            {
              id: dish1Id,
              name: `Test Biryani ${tag}`,
              description: 'Spiced rice',
              category: 'Biryani',
              priceCents: 35000,
              prepMinutes: 15,
              isVeg: false,
              imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-015',
              customizations: []
            },
            {
              id: dish2Id,
              name: `Test Paneer ${tag}`,
              description: 'Charred paneer',
              category: 'Starters',
              priceCents: 26000,
              prepMinutes: 12,
              isVeg: true,
              imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-107',
              customizations: []
            }
          ]
        },
        {
          id: rest2Id,
          ownerUserId: missingOwnerId,
          name: `Test Curated Kitchen B ${tag}`,
          city: 'Bengaluru',
          description: 'Desc B',
          cuisine: 'South Indian',
          address: '100 Feet Road',
          lat: 12.97,
          lng: 77.64,
          avgPrepMinutes: 10,
          rating: 4.9,
          reviewCount: 250,
          operatingHours: '07:00 AM - 10:00 PM',
          minOrderCents: 9900,
          deliveryFeeCents: 0,
          promoBadge: null,
          deliveryTimeLabel: '20-25 min',
          coverImageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-04',
          logoUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/restaurants/cover-04',
          items: [
            {
              id: dish3Id,
              name: `Test Dosa ${tag}`,
              description: 'Crispy dosa',
              category: 'Dosa',
              priceCents: 18000,
              prepMinutes: 8,
              isVeg: true,
              imageUrl: 'https://res.cloudinary.com/ro4he3rb/image/upload/f_auto,q_auto/v1/tomato-live/dishes/dish-022',
              customizations: []
            }
          ]
        }
      ];

      const firstRun = await seedPublicCatalogInTx(client, syntheticCatalog, syntheticOwners);
      expect(firstRun.ownersCreated).toBe(1);
      expect(firstRun.ownersReused).toBe(1);
      expect(firstRun.restaurantsInserted).toBe(2);
      expect(firstRun.restaurantsExisting).toBe(0);
      expect(firstRun.menuItemsInserted).toBe(3);
      expect(firstRun.menuItemsSkipped).toBe(0);

      const ownerAfterFirst = await client.query<{ name: string; password_hash: string; owner_user_id: string }>(
        `SELECT u.name, u.password_hash, r.owner_user_id
         FROM users u JOIN restaurants r ON r.owner_user_id = u.id
         WHERE r.id = $1`,
        [rest1Id]
      );
      expect(ownerAfterFirst.rows[0].owner_user_id).toBe(existingOwnerId);
      expect(ownerAfterFirst.rows[0].name).toBe('Existing Owner Name');
      expect(ownerAfterFirst.rows[0].password_hash).toBe(existingPasswordHash);

      const secondRun = await seedPublicCatalogInTx(client, syntheticCatalog, syntheticOwners);
      expect(secondRun.ownersCreated).toBe(0);
      expect(secondRun.ownersReused).toBe(2);
      expect(secondRun.restaurantsInserted).toBe(0);
      expect(secondRun.restaurantsExisting).toBe(2);
      expect(secondRun.menuItemsInserted).toBe(0);
      expect(secondRun.menuItemsSkipped).toBe(3);

      await client.query(`UPDATE menu_items SET price_cents = 39900 WHERE id = $1`, [dish1Id]);
      const collisionCatalog: SeedRestaurant[] = [
        {
          ...syntheticCatalog[0],
          id: crypto.randomUUID(),
          items: [
            {
              ...syntheticCatalog[0].items[0],
              id: crypto.randomUUID(),
              name: syntheticCatalog[0].items[0].name.toUpperCase(),
              priceCents: 11100
            }
          ]
        }
      ];

      const collisionRun = await seedPublicCatalogInTx(client, collisionCatalog, syntheticOwners);
      expect(collisionRun.restaurantsInserted).toBe(0);
      expect(collisionRun.restaurantsExisting).toBe(1);
      expect(collisionRun.menuItemsInserted).toBe(0);
      expect(collisionRun.menuItemsSkipped).toBe(1);

      const priceCheck = await client.query<{ price_cents: number }>(
        `SELECT price_cents FROM menu_items WHERE id = $1`,
        [dish1Id]
      );
      expect(priceCheck.rows[0].price_cents).toBe(39900);

      const [customRestCheck, customDishCheck, hiddenCheck, orderCheck] = await Promise.all([
        client.query<{ is_public_catalog: boolean }>(`SELECT is_public_catalog FROM restaurants WHERE id = $1`, [customRestId]),
        client.query<{ price_cents: number }>(`SELECT price_cents FROM menu_items WHERE id = $1`, [customDishId]),
        client.query<{ is_public_catalog: boolean }>(`SELECT is_public_catalog FROM restaurants WHERE id = $1`, [hiddenFixtureRestId]),
        client.query<{ status: string }>(`SELECT status FROM orders WHERE id = $1`, [existingOrderId])
      ]);
      expect(customRestCheck.rows[0].is_public_catalog).toBe(true);
      expect(customDishCheck.rows[0].price_cents).toBe(45000);
      expect(hiddenCheck.rows[0].is_public_catalog).toBe(false);
      expect(orderCheck.rows[0].status).toBe('CONFIRMED');

      await client.query('ROLLBACK');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });

  it('seeds all 24 curated INDIA_DEMO_RESTAURANTS and 168 menu items idempotently without disturbing existing catalog or fixtures', async () => {
    const first = await seedPublicCatalog();
    expect(first.totalCatalogRestaurants).toBe(24);
    expect(first.totalCatalogMenuItems).toBe(168);

    const second = await seedPublicCatalog();
    expect(second.restaurantsInserted).toBe(0);
    expect(second.restaurantsExisting).toBe(24);
    expect(second.menuItemsInserted).toBe(0);
    expect(second.menuItemsSkipped).toBe(168);

    const curatedIds = INDIA_DEMO_RESTAURANTS.map((r) => r.id);
    const { rows } = await query<{ public_curated: number; items_count: number }>(
      `SELECT
         COUNT(DISTINCT r.id) FILTER (WHERE r.is_public_catalog = TRUE)::int AS public_curated,
         COUNT(m.id)::int AS items_count
       FROM restaurants r
       JOIN menu_items m ON m.restaurant_id = r.id
       WHERE r.id = ANY($1::uuid[])`,
      [curatedIds]
    );
    expect(rows[0].public_curated).toBe(24);
    expect(rows[0].items_count).toBeGreaterThanOrEqual(168);
  });
});
