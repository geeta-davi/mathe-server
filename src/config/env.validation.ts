import * as Joi from 'joi';

/**
 * Dev default CORS allowlist: the admin SPA (Vite :5173) and the Expo dev
 * client/web (:8081). Lock down to real domains in production.
 */
export const DEFAULT_CORS_ORIGINS =
  'http://localhost:5173,http://localhost:8081';

/**
 * Validates and types the environment. ConfigModule runs this on boot and
 * refuses to start if anything required is missing or malformed. `.unknown(true)`
 * lets later phases (auth/notifications/streaks/battle) append vars without
 * editing a central allowlist; add the new keys here as those modules land.
 */
export const envValidationSchema = Joi.object({
  // --- Runtime ---
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().port().default(4000),

  // Comma-separated browser origins allowed to call the API (CORS).
  CORS_ORIGINS: Joi.string().default(DEFAULT_CORS_ORIGINS),

  // --- Postgres ---
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(5432),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),
  DB_SSL: Joi.boolean().default(false),
  DB_LOGGING: Joi.boolean().default(false),
  // Dev convenience: auto-sync schema from entities. NEVER true in production.
  DB_SYNCHRONIZE: Joi.boolean().default(false),
  // Max Postgres connections per pool. Bounded small under e2e so parallel
  // workers don't exhaust `max_connections`.
  DB_POOL_MAX: Joi.number().min(1).default(10),

  // --- Redis (sessions: instant logout + refresh) ---
  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').optional(),
  // Logical Redis db index. Dev/prod use 0; the e2e suite pins 15 (isolation).
  REDIS_DB: Joi.number().integer().min(0).max(15).default(2),

  // --- End-user (social) auth ---
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL_DAYS: Joi.number().default(30),
  // Comma-separated Google OAuth client IDs (ios, android, web) accepted as the
  // ID token audience.
  GOOGLE_CLIENT_IDS: Joi.string().required(),
  // When a social login's verified email matches an existing account, link to it
  // instead of creating a duplicate user. Off by default (identity = provider+sub).
  AUTH_LINK_BY_EMAIL: Joi.boolean().default(false),

  // --- Geo / locale (auto-detect country at sign-in when the device omits it) ---
  // Offline IP → country fallback via geoip-lite. Disable if always behind a CDN
  // that sets the country header (then GEOIP_COUNTRY_HEADER alone suffices).
  GEOIP_ENABLED: Joi.boolean().default(true),
  // Trusted proxy header carrying the ISO country (e.g. Cloudflare's cf-ipcountry).
  GEOIP_COUNTRY_HEADER: Joi.string().default('cf-ipcountry'),

  // --- Platform staff (admin dashboard) auth ---
  // Separate from the end-user JWT secret. Required.
  ADMIN_JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  ADMIN_JWT_ACCESS_TTL: Joi.string().default('15m'),
  // First SUPER_ADMIN, seeded by `npm run db:seed`. Optional — the seed skips if unset.
  // tlds:false so dev addresses like admin@mathbooster.local are accepted.
  ADMIN_BOOTSTRAP_EMAIL: Joi.string()
    .email({ tlds: { allow: false } })
    .optional(),
  ADMIN_BOOTSTRAP_PASSWORD: Joi.string().min(8).optional(),
  // Admin SPA base URL (for invite links, later).
  ADMIN_APP_URL: Joi.string().uri().default('http://localhost:5174'),

  // --- Storage (Cloudflare R2 for avatars; `console` driver = dev/test stub) ---
  STORAGE_DRIVER: Joi.string().valid('r2', 'console').default('console'),
  R2_ACCOUNT_ID: Joi.string().when('STORAGE_DRIVER', {
    is: 'r2',
    then: Joi.required(),
  }),
  R2_ACCESS_KEY_ID: Joi.string().when('STORAGE_DRIVER', {
    is: 'r2',
    then: Joi.required(),
  }),
  R2_SECRET_ACCESS_KEY: Joi.string().when('STORAGE_DRIVER', {
    is: 'r2',
    then: Joi.required(),
  }),
  R2_BUCKET: Joi.string().when('STORAGE_DRIVER', {
    is: 'r2',
    then: Joi.required(),
  }),
  // Public/CDN base URL that serves objects (NOT the S3 endpoint). Required for
  // r2; defaults to a stub base under the console driver.
  R2_PUBLIC_BASE_URL: Joi.string()
    .uri()
    .when('STORAGE_DRIVER', {
      is: 'r2',
      then: Joi.required(),
      otherwise: Joi.string().uri().default('http://localhost:4000/__storage'),
    }),
  R2_UPLOAD_URL_TTL_SECONDS: Joi.number().min(60).max(3600).default(300),
  AVATAR_MAX_BYTES: Joi.number().default(5 * 1024 * 1024),
}).unknown(true);

export interface EnvVars {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  CORS_ORIGINS: string;

  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_NAME: string;
  DB_SSL: boolean;
  DB_LOGGING: boolean;
  DB_SYNCHRONIZE: boolean;
  DB_POOL_MAX: number;

  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_PASSWORD?: string;
  REDIS_DB: number;

  JWT_ACCESS_SECRET: string;
  JWT_ACCESS_TTL: string;
  JWT_REFRESH_TTL_DAYS: number;
  GOOGLE_CLIENT_IDS: string;
  AUTH_LINK_BY_EMAIL: boolean;

  GEOIP_ENABLED: boolean;
  GEOIP_COUNTRY_HEADER: string;

  ADMIN_JWT_ACCESS_SECRET: string;
  ADMIN_JWT_ACCESS_TTL: string;
  ADMIN_BOOTSTRAP_EMAIL?: string;
  ADMIN_BOOTSTRAP_PASSWORD?: string;
  ADMIN_APP_URL: string;

  STORAGE_DRIVER: 'r2' | 'console';
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET?: string;
  R2_PUBLIC_BASE_URL: string;
  R2_UPLOAD_URL_TTL_SECONDS: number;
  AVATAR_MAX_BYTES: number;
}
