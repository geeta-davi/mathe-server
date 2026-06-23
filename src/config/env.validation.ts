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
  PORT: Joi.number().port().default(3000),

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
}
