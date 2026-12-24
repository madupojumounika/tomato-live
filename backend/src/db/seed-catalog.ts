import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PoolClient } from 'pg';
import { INDIA_DEMO_RESTAURANTS, SeedRestaurant } from './india-catalog-data.js';
import { pool, withTransaction } from './pool.js';
import { logger } from '../utils/logger.js';

export interface CatalogOwnerSpec {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: 'RESTAURANT';
}

export const CATALOG_OWNERS: Record<string, CatalogOwnerSpec> = {
  '00000000-0000-4000-8000-000000000003': {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'restaurant@tomatolive.dev',
    name: 'Vikram Seth',
    phone: '+919800000003',
    role: 'RESTAURANT'
  },
  '00000000-0000-4000-8000-000000000004': {
    id: '00000000-0000-4000-8000-000000000004',
    email: 'burgerhouse@tomatolive.dev',
    name: 'Neha Kapoor',
    phone: '+919800000004',
    role: 'RESTAURANT'
  }
};

export interface CatalogSeedSummary {
  ownersCreated: number;
  ownersReused: number;
  restaurantsInserted: number;
  restaurantsExisting: number;
  menuItemsInserted: number;
  menuItemsSkipped: number;
  totalCatalogRestaurants: number;
  totalCatalogMenuItems: number;
}

export async function seedPublicCatalogInTx(
  client: PoolClient,
  catalog: SeedRestaurant[] = INDIA_DEMO_RESTAURANTS,
  owners: Record<string, CatalogOwnerSpec> = CATALOG_OWNERS
): Promise<CatalogSeedSummary> {
  let ownersCreated = 0;
  let ownersReused = 0;
  let restaurantsInserted = 0;
  let restaurantsExisting = 0;
  let menuItemsInserted = 0;
  let menuItemsSkipped = 0;

  const resolvedOwners = new Map<string, string>();
  const requiredOwnerIds = Array.from(new Set(catalog.map((r) => r.ownerUserId)));

  for (const ownerId of requiredOwnerIds) {
    const spec: CatalogOwnerSpec = owners[ownerId] ?? {
      id: ownerId,
      email: `partner-${ownerId.slice(0, 8)}@tomatolive.dev`,
      name: 'Tomato Live Kitchen Partner',
      phone: '+919800000099',
      role: 'RESTAURANT'
    };

    const existingOwner = await client.query<{ id: string }>(
      `SELECT id FROM users WHERE id = $1 OR LOWER(email) = LOWER($2) LIMIT 1`,
      [spec.id, spec.email]
    );

    if (existingOwner.rows[0]) {
      resolvedOwners.set(ownerId, existingOwner.rows[0].id);
      ownersReused++;
      continue;
    }

    const randomSecret = crypto.randomBytes(32).toString('hex');
    const passwordHash = await bcrypt.hash(randomSecret, 10);
    const insertedOwner = await client.query<{ id: string }>(
      `INSERT INTO users (id, email, password_hash, name, phone, role)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [spec.id, spec.email, passwordHash, spec.name, spec.phone, spec.role]
    );

    if (insertedOwner.rows[0]) {
      resolvedOwners.set(ownerId, insertedOwner.rows[0].id);
      ownersCreated++;
    } else {
      const fallbackOwner = await client.query<{ id: string }>(
        `SELECT id FROM users WHERE id = $1 OR LOWER(email) = LOWER($2) LIMIT 1`,
        [spec.id, spec.email]
      );
      if (!fallbackOwner.rows[0]) {
        throw new Error(`Unable to resolve catalog owner user for ${spec.email}`);
      }
      resolvedOwners.set(ownerId, fallbackOwner.rows[0].id);
      ownersReused++;
    }
  }

  for (const r of catalog) {
    const ownerUserId = resolvedOwners.get(r.ownerUserId) ?? r.ownerUserId;
    let targetRestaurantId = r.id;

    const existingById = await client.query<{ id: string; is_public_catalog: boolean }>(
      `SELECT id, is_public_catalog FROM restaurants WHERE id = $1 LIMIT 1`,
      [r.id]
    );

    if (existingById.rows[0]) {
      if (!existingById.rows[0].is_public_catalog) {
        await client.query(
          `UPDATE restaurants SET is_public_catalog = TRUE WHERE id = $1`,
          [r.id]
        );
      }
      restaurantsExisting++;
    } else {
      const existingByName = await client.query<{ id: string }>(
        `SELECT id FROM restaurants WHERE LOWER(name) = LOWER($1) LIMIT 1`,
        [r.name]
      );

      if (existingByName.rows[0]) {
        targetRestaurantId = existingByName.rows[0].id;
        restaurantsExisting++;
      } else {
        const insertedRest = await client.query<{ id: string }>(
          `INSERT INTO restaurants (
             id, owner_user_id, name, city, description, cuisine, address, lat, lng,
             avg_prep_minutes, rating, review_count, operating_hours, min_order_cents,
             delivery_fee_cents, promo_badge, delivery_time_label, cover_image_url,
             logo_url, is_simulated, is_public_catalog
           )
           VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, $9,
             $10, $11, $12, $13, $14,
             $15, $16, $17, $18,
             $19, TRUE, TRUE
           )
           ON CONFLICT (id) DO NOTHING
           RETURNING id`,
          [
            r.id,
            ownerUserId,
            r.name,
            r.city,
            r.description,
            r.cuisine,
            r.address,
            r.lat,
            r.lng,
            r.avgPrepMinutes,
            r.rating,
            r.reviewCount,
            r.operatingHours,
            r.minOrderCents,
            r.deliveryFeeCents,
            r.promoBadge,
            r.deliveryTimeLabel,
            r.coverImageUrl,
            r.logoUrl
          ]
        );

        if (insertedRest.rows[0]) {
          restaurantsInserted++;
        } else {
          restaurantsExisting++;
        }
      }
    }

    for (const item of r.items) {
      const insertedItem = await client.query<{ id: string }>(
        `INSERT INTO menu_items (
           id, restaurant_id, name, description, category, price_cents,
           prep_minutes, is_veg, image_url, customizations
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [
          item.id,
          targetRestaurantId,
          item.name,
          item.description,
          item.category,
          item.priceCents,
          item.prepMinutes,
          item.isVeg,
          item.imageUrl,
          JSON.stringify(item.customizations)
        ]
      );

      if (insertedItem.rows[0]) {
        menuItemsInserted++;
      } else {
        menuItemsSkipped++;
      }
    }
  }

  return {
    ownersCreated,
    ownersReused,
    restaurantsInserted,
    restaurantsExisting,
    menuItemsInserted,
    menuItemsSkipped,
    totalCatalogRestaurants: catalog.length,
    totalCatalogMenuItems: catalog.reduce((sum, r) => sum + r.items.length, 0)
  };
}

export async function seedPublicCatalog(
  catalog: SeedRestaurant[] = INDIA_DEMO_RESTAURANTS,
  owners: Record<string, CatalogOwnerSpec> = CATALOG_OWNERS
): Promise<CatalogSeedSummary> {
  return withTransaction((client) => seedPublicCatalogInTx(client, catalog, owners));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seedPublicCatalog()
    .then(async (summary) => {
      logger.info(summary, 'Additive public catalog seed completed safely');
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error({ err }, 'Additive public catalog seed failed');
      await pool.end().catch(() => {});
      process.exit(1);
    });
}
