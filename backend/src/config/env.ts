import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://tomato:tomato_dev_password@localhost:5432/tomato_live'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  JWT_SECRET: z
    .string()
    .min(16)
    .default('local-dev-jwt-secret-change-in-production-32chars'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  PAYMENT_WEBHOOK_SECRET: z.string().min(8).default('whsec_aiopen_r2_test'),
  PAYMENT_WEBHOOK_SIGNATURE_HEADER: z.string().default('x-signature'),
  PAYMENT_WEBHOOK_TIMESTAMP_HEADER: z.string().default('x-tomato-timestamp'),
  PAYMENT_WEBHOOK_TOLERANCE_SEC: z.coerce.number().int().positive().default(300),
  ENABLE_EVAL_HOOKS: z
    .string()
    .transform((v) => v !== 'false' && v !== '0')
    .default('true'),
  EVAL_ADMIN_KEY: z.string().default('local-dev-eval-key'),
  RUN_EMBEDDED_WORKER: z
    .string()
    .transform((v) => v !== 'false' && v !== '0')
    .default('true'),
  DISPATCH_OFFER_TTL_SECONDS: z.coerce.number().int().positive().default(30),
  DISPATCH_SEARCH_RADIUS_KM: z.coerce.number().positive().default(8),
  DISPATCH_MAX_CANDIDATES: z.coerce.number().int().positive().default(15),
  RIDER_STALE_LOCATION_SECONDS: z.coerce.number().int().positive().default(60),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(300),
  AI_PROVIDER: z.enum(['openai', 'deterministic']).default('openai'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default('')
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
    throw new Error('Invalid environment configuration');
  }
  return parsed.data;
}

export const env: Env = loadEnv();
