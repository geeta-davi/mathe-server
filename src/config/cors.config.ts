import { INestApplication } from '@nestjs/common';
import { DEFAULT_CORS_ORIGINS } from './env.validation';

/**
 * Browser/native clients (mb-admin :5173, Expo dev :8081) call the API
 * cross-origin and the auth flow sends credentials, so CORS must allow the
 * specific origins with `credentials: true`.
 *
 * The allowlist comes from `CORS_ORIGINS` (comma-separated). We read it from
 * `process.env` so `applyCors` stays dependency-free like the other bootstrap
 * configs — usable even by isolated test modules without ConfigModule. Lock it
 * down to the real domains in production.
 */
export function applyCors(app: INestApplication): void {
  const origins = (process.env.CORS_ORIGINS ?? DEFAULT_CORS_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins,
    credentials: true,
  });
}
