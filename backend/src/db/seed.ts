import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from './pool.js';
import { redis, redisPub, redisSub, RIDER_GEO_KEY, RIDER_HEARTBEAT_PREFIX } from './redis.js';
import { INDIA_DEMO_RESTAURANTS } from './india-catalog-data.js';
import { logger } from '../utils/logger.js';

export const DEMO_USERS = {
  admin: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@tomatolive.dev',
    password: 'Password123!',
    name: 'Ananya Rao',
    phone: '+919800000001',
    role: 'ADMIN'
  },
  customer: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'customer@tomatolive.dev',
    password: 'Password123!',
    name: 'Aarav Mehta',
    phone: '+919800000002',
    role: 'CUSTOMER'
  },
  restaurantOwner1: {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'restaurant@tomatolive.dev',
    password: 'Password123!',
    name: 'Vikram Seth',
    phone: '+919800000003',
    role: 'RESTAURANT'
  },
  restaurantOwner2: {
    id: '00000000-0000-4000-8000-000000000004',
    email: 'burgerhouse@tomatolive.dev',
    password: 'Password123!',
    name: 'Neha Kapoor',
    phone: '+919800000004',
    role: 'RESTAURANT'
  },
  rider1: {
    id: '00000000-0000-4000-8000-000000000011',
    email: 'rider@tomatolive.dev',
    password: 'Password123!',
    name: 'Rahul Kumar',
    phone: '+919800000011',
    role: 'RIDER'
  },
  rider2: {
    id: '00000000-0000-4000-8000-000000000012',
    email: 'suresh.rider@tomatolive.dev',
    password: 'Password123!',
    name: 'Suresh Reddy',
    phone: '+919800000012',
    role: 'RIDER'
  },
  rider3: {
    id: '00000000-0000-4000-8000-000000000013',
    email: 'priya.rider@tomatolive.dev',
    password: 'Password123!',
    name: 'Priya Sharma',
    phone: '+919800000013',
    role: 'RIDER'
  },
  rider4: {
    id: '00000000-0000-4000-8000-000000000014',
    email: 'arjun.rider@tomatolive.dev',
    password: 'Password123!',
    name: 'Arjun Singh',
    phone: '+919800000014',
    role: 'RIDER'
  },
  riderBlr: {
    id: '00000000-0000-4000-8000-000000000015',
    email: 'karthik.blr@tomatolive.dev',
    password: 'Password123!',
    name: 'Karthik Gowda',
    phone: '+919800000015',
    role: 'RIDER'
  },
  riderChe: {
    id: '00000000-0000-4000-8000-000000000016',
    email: 'vignesh.che@tomatolive.dev',
    password: 'Password123!',
    name: 'Vignesh Iyer',
    phone: '+919800000016',
    role: 'RIDER'
  },
  riderMum: {
    id: '00000000-0000-4000-8000-000000000017',
    email: 'rohan.mum@tomatolive.dev',
    password: 'Password123!',
    name: 'Rohan Deshmukh',
    phone: '+919800000017',
    role: 'RIDER'
  },
  riderPun: {
    id: '00000000-0000-4000-8000-000000000018',
    email: 'amit.pun@tomatolive.dev',
    password: 'Password123!',
    name: 'Amit Kulkarni',
    phone: '+919800000018',
    role: 'RIDER'
  },
  riderDel: {
    id: '00000000-0000-4000-8000-000000000019',
    email: 'deepak.del@tomatolive.dev',
    password: 'Password123!',
    name: 'Deepak Verma',
    phone: '+919800000019',
    role: 'RIDER'
  },
  riderKol: {
    id: '00000000-0000-4000-8000-000000000020',
    email: 'sourav.kol@tomatolive.dev',
    password: 'Password123!',
    name: 'Sourav Chatterjee',
    phone: '+919800000020',
    role: 'RIDER'
  },
  riderAhm: {
    id: '00000000-0000-4000-8000-000000000021',
    email: 'parth.ahm@tomatolive.dev',
    password: 'Password123!',
    name: 'Parth Patel',
    phone: '+919800000021',
    role: 'RIDER'
  }
} as const;

const SEEDED_RIDERS = [
  {
    id: '30000000-0000-4000-8000-000000000001',
    userId: DEMO_USERS.rider1.id,
    vehicleType: 'SCOOTER',
    status: 'ONLINE',
    capacity: 3,
    activeOrderCount: 1,
    rating: 4.8,
    earningsTodayCents: 185000,
    totalDeliveries: 412,
    lat: 17.4162,
    lng: 78.4495
  },
  {
    id: '30000000-0000-4000-8000-000000000002',
    userId: DEMO_USERS.rider2.id,
    vehicleType: 'MOTORCYCLE',
    status: 'ONLINE',
    capacity: 2,
    activeOrderCount: 0,
    rating: 4.7,
    earningsTodayCents: 142000,
    totalDeliveries: 298,
    lat: 17.4204,
    lng: 78.4312
  },
  {
    id: '30000000-0000-4000-8000-000000000003',
    userId: DEMO_USERS.rider3.id,
    vehicleType: 'E_BIKE',
    status: 'OFFLINE',
    capacity: 2,
    activeOrderCount: 0,
    rating: 4.9,
    earningsTodayCents: 98000,
    totalDeliveries: 520,
    lat: 17.4351,
    lng: 78.4071
  },
  {
    id: '30000000-0000-4000-8000-000000000004',
    userId: DEMO_USERS.rider4.id,
    vehicleType: 'SCOOTER',
    status: 'ONLINE',
    capacity: 2,
    activeOrderCount: 0,
    rating: 4.6,
    earningsTodayCents: 119000,
    totalDeliveries: 185,
    lat: 17.4095,
    lng: 78.4521
  },
  {
    id: '30000000-0000-4000-8000-000000000005',
    userId: DEMO_USERS.riderBlr.id,
    vehicleType: 'E_BIKE',
    status: 'ONLINE',
    capacity: 3,
    activeOrderCount: 0,
    rating: 4.9,
    earningsTodayCents: 164000,
    totalDeliveries: 342,
    lat: 12.974,
    lng: 77.618
  },
  {
    id: '30000000-0000-4000-8000-000000000006',
    userId: DEMO_USERS.riderChe.id,
    vehicleType: 'SCOOTER',
    status: 'ONLINE',
    capacity: 2,
    activeOrderCount: 0,
    rating: 4.8,
    earningsTodayCents: 131000,
    totalDeliveries: 274,
    lat: 13.025,
    lng: 80.252
  },
  {
    id: '30000000-0000-4000-8000-000000000007',
    userId: DEMO_USERS.riderMum.id,
    vehicleType: 'MOTORCYCLE',
    status: 'ONLINE',
    capacity: 3,
    activeOrderCount: 0,
    rating: 4.8,
    earningsTodayCents: 196000,
    totalDeliveries: 485,
    lat: 19.041,
    lng: 72.831
  },
  {
    id: '30000000-0000-4000-8000-000000000008',
    userId: DEMO_USERS.riderPun.id,
    vehicleType: 'SCOOTER',
    status: 'ONLINE',
    capacity: 2,
    activeOrderCount: 0,
    rating: 4.7,
    earningsTodayCents: 128000,
    totalDeliveries: 230,
    lat: 18.522,
    lng: 73.861
  },
  {
    id: '30000000-0000-4000-8000-000000000009',
    userId: DEMO_USERS.riderDel.id,
    vehicleType: 'MOTORCYCLE',
    status: 'ONLINE',
    capacity: 3,
    activeOrderCount: 0,
    rating: 4.7,
    earningsTodayCents: 175000,
    totalDeliveries: 390,
    lat: 28.628,
    lng: 77.206
  },
  {
    id: '30000000-0000-4000-8000-000000000010',
    userId: DEMO_USERS.riderKol.id,
    vehicleType: 'E_BIKE',
    status: 'ONLINE',
    capacity: 2,
    activeOrderCount: 0,
    rating: 4.9,
    earningsTodayCents: 149000,
    totalDeliveries: 315,
    lat: 22.559,
    lng: 88.368
  },
  {
    id: '30000000-0000-4000-8000-000000000011',
    userId: DEMO_USERS.riderAhm.id,
    vehicleType: 'SCOOTER',
    status: 'ONLINE',
    capacity: 2,
    activeOrderCount: 0,
    rating: 4.8,
    earningsTodayCents: 138000,
    totalDeliveries: 268,
    lat: 23.034,
    lng: 72.551
  }
];

export async function runSeed(): Promise<void> {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  await withTransaction(async (client) => {
    for (const u of Object.values(DEMO_USERS)) {
      await client.query(
        `INSERT INTO users (id, email, password_hash, name, phone, role)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO UPDATE
           SET name = EXCLUDED.name, role = EXCLUDED.role, phone = EXCLUDED.phone`,
        [u.id, u.email, passwordHash, u.name, u.phone, u.role]
      );
    }

    const curatedRestaurantIds = INDIA_DEMO_RESTAURANTS.map((r) => r.id);
    await client.query(
      `UPDATE restaurants SET is_public_catalog = FALSE WHERE NOT (id = ANY($1::uuid[]))`,
      [curatedRestaurantIds]
    );

    for (const r of INDIA_DEMO_RESTAURANTS) {
      await client.query(
        `INSERT INTO restaurants (
           id, owner_user_id, name, city, description, cuisine, address, lat, lng,
           avg_prep_minutes, rating, review_count, operating_hours, min_order_cents,
           delivery_fee_cents, promo_badge, delivery_time_label, cover_image_url,
           logo_url, is_simulated, is_public_catalog
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, TRUE, TRUE)
         ON CONFLICT (id) DO UPDATE
           SET name = EXCLUDED.name,
               city = EXCLUDED.city,
               description = EXCLUDED.description,
               cuisine = EXCLUDED.cuisine,
               address = EXCLUDED.address,
               lat = EXCLUDED.lat,
               lng = EXCLUDED.lng,
               avg_prep_minutes = EXCLUDED.avg_prep_minutes,
               rating = EXCLUDED.rating,
               review_count = EXCLUDED.review_count,
               operating_hours = EXCLUDED.operating_hours,
               min_order_cents = EXCLUDED.min_order_cents,
               delivery_fee_cents = EXCLUDED.delivery_fee_cents,
               promo_badge = EXCLUDED.promo_badge,
               delivery_time_label = EXCLUDED.delivery_time_label,
               cover_image_url = EXCLUDED.cover_image_url,
               logo_url = EXCLUDED.logo_url,
               is_public_catalog = TRUE`,
        [
          r.id,
          r.ownerUserId,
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

      const keepIds = r.items.map((i) => i.id);
      await client.query(
        `DELETE FROM menu_items WHERE restaurant_id = $1 AND NOT (id = ANY($2::uuid[]))`,
        [r.id, keepIds]
      );
      await client.query(
        `UPDATE menu_items SET name = '__seed_tmp_' || id::text WHERE restaurant_id = $1 AND id = ANY($2::uuid[])`,
        [r.id, keepIds]
      );

      for (const item of r.items) {
        await client.query(
          `INSERT INTO menu_items (
             id, restaurant_id, name, description, category, price_cents,
             prep_minutes, is_veg, image_url, customizations
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
           ON CONFLICT (id) DO UPDATE
             SET restaurant_id = EXCLUDED.restaurant_id,
                 name = EXCLUDED.name,
                 description = EXCLUDED.description,
                 category = EXCLUDED.category,
                 price_cents = EXCLUDED.price_cents,
                 prep_minutes = EXCLUDED.prep_minutes,
                 is_veg = EXCLUDED.is_veg,
                 image_url = EXCLUDED.image_url,
                 customizations = EXCLUDED.customizations`,
          [
            item.id,
            r.id,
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
      }
    }

    for (const rider of SEEDED_RIDERS) {
      await client.query(
        `INSERT INTO riders (
           id, user_id, vehicle_type, status, capacity, active_order_count,
           rating, earnings_today_cents, total_deliveries, last_lat, last_lng,
           last_location_at, location_source, is_simulated
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), 'SIMULATED_SEED', TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [
          rider.id,
          rider.userId,
          rider.vehicleType,
          rider.status,
          rider.capacity,
          rider.activeOrderCount,
          rider.rating,
          rider.earningsTodayCents,
          rider.totalDeliveries,
          rider.lat,
          rider.lng
        ]
      );
    }

    const sampleOrders = [
      {
        id: '40000000-0000-4000-8000-000000010423',
        orderNumber: 10423,
        restaurantId: '10000000-0000-4000-8000-000000000001',
        riderId: SEEDED_RIDERS[0].id,
        status: 'ON_THE_WAY',
        paymentStatus: 'PAID',
        subtotalCents: 34900,
        totalCents: 38400,
        address: 'Plot 42, Kavuri Hills, Madhapur, Hyderabad',
        lat: 17.4342,
        lng: 78.3991,
        itemName: 'Double Margherita Wood-Fired Pizza',
        itemId: '20000000-0000-4000-8000-000000000001'
      },
      {
        id: '40000000-0000-4000-8000-000000010422',
        orderNumber: 10422,
        restaurantId: '10000000-0000-4000-8000-000000000002',
        riderId: null,
        status: 'PREPARING',
        paymentStatus: 'PAID',
        subtotalCents: 28900,
        totalCents: 31900,
        address: 'Flat 301, Jubilee Enclave, Hyderabad',
        lat: 17.441,
        lng: 78.382,
        itemName: 'Double Smash Cheddar Burger',
        itemId: '20000000-0000-4000-8000-000000000004'
      },
      {
        id: '40000000-0000-4000-8000-000000010421',
        orderNumber: 10421,
        restaurantId: '10000000-0000-4000-8000-000000000003',
        riderId: SEEDED_RIDERS[1].id,
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        subtotalCents: 38900,
        totalCents: 42400,
        address: 'Cyber Towers Lane, HITEC City, Hyderabad',
        lat: 17.4504,
        lng: 78.381,
        itemName: 'Hyderabadi Chicken Dum Biryani',
        itemId: '20000000-0000-4000-8000-000000000006'
      }
    ];

    for (const o of sampleOrders) {
      const { rowCount } = await client.query(
        `INSERT INTO orders (
           id, order_number, customer_id, restaurant_id, assigned_rider_id,
           status, payment_status, subtotal_cents, delivery_fee_cents, total_cents,
           delivery_address, delivery_lat, delivery_lng,
           estimated_prep_minutes, estimated_delivery_at, confirmed_at,
           assigned_at, delivered_at, is_simulated
         )
         VALUES (
           $1, $2, $3, $4, $5::uuid, $6, $7, $8, 3500, $9, $10, $11, $12, 15,
           NOW() + INTERVAL '12 minutes', NOW() - INTERVAL '15 minutes',
           CASE WHEN $5::uuid IS NOT NULL THEN NOW() - INTERVAL '8 minutes' ELSE NULL END,
           CASE WHEN $6 = 'DELIVERED' THEN NOW() - INTERVAL '2 minutes' ELSE NULL END,
           TRUE
         )
         ON CONFLICT (id) DO NOTHING`,
        [
          o.id,
          o.orderNumber,
          DEMO_USERS.customer.id,
          o.restaurantId,
          o.riderId,
          o.status,
          o.paymentStatus,
          o.subtotalCents,
          o.totalCents,
          o.address,
          o.lat,
          o.lng
        ]
      );

      if (rowCount && rowCount > 0) {
        await client.query(
          `INSERT INTO order_items (order_id, menu_item_id, name, quantity, unit_price_cents)
           VALUES ($1, $2, $3, 1, $4)`,
          [o.id, o.itemId, o.itemName, o.subtotalCents]
        );
        await client.query(
          `INSERT INTO order_events (order_id, event_type, to_status, actor_role, metadata)
           VALUES ($1, 'SEEDED_ORDER', $2, 'ADMIN', '{"isSimulated":true}'::jsonb)`,
          [o.id, o.status]
        );
      }
    }

    await client.query(
      `INSERT INTO system_settings (key, value)
       VALUES
         ('dispatch_config', '{"offerTtlSeconds":30,"searchRadiusKm":8,"maxCandidates":15,"staleLocationSeconds":60}'::jsonb),
         ('sla_thresholds', '{"prepDelayWarningMinutes":18,"deliveryDelayWarningMinutes":35}'::jsonb)
       ON CONFLICT (key) DO NOTHING`
    );
  });

  try {
    for (const rider of SEEDED_RIDERS) {
      if (rider.status === 'ONLINE') {
        await redis.geoadd(RIDER_GEO_KEY, rider.lng, rider.lat, rider.id);
        await redis.set(
          `${RIDER_HEARTBEAT_PREFIX}${rider.id}`,
          new Date().toISOString(),
          'EX',
          60
        );
      }
    }
  } catch (err) {
    logger.warn({ err }, 'Redis GEO seed sync skipped (Redis unavailable)');
  }

  logger.info(
    { restaurants: INDIA_DEMO_RESTAURANTS.length, riders: SEEDED_RIDERS.length },
    'India-wide seed completed successfully'
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeed()
    .then(async () => {
      await Promise.allSettled([redis.quit(), redisPub.quit(), redisSub.quit(), pool.end()]);
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err }, 'Seed failed');
      process.exit(1);
    });
}
