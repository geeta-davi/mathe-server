// Test environment overrides, applied before the app/config loads. Set here (not
// in .env) so they apply no matter how jest is invoked. dotenv / @nestjs/config
// do not override variables already present in process.env, so these win. The DB
// HOST/USERNAME/PASSWORD and REDIS_HOST still come from .env.

// Make sure any NODE_ENV-conditional behaviour never runs inside the suite.
process.env.NODE_ENV = 'test';

// Run the whole e2e suite against the dedicated test database, never the dev DB.
process.env.DB_NAME = 'mb_server_test';

// The schema is built once in global-setup.ts; individual app instances must not
// re-run synchronize.
process.env.DB_SYNCHRONIZE = 'false';

// Keep the pool small so the suite stays well under Postgres `max_connections`.
process.env.DB_POOL_MAX = '5';

// Isolate test Redis keys from dev on a shared server by pinning the last logical
// database index. Dev/prod stay on db 0.
process.env.REDIS_DB = '15';

// Stable test secrets so the suite never depends on a developer's .env values.
process.env.JWT_ACCESS_SECRET = 'test-jwt-access-secret-0123456789';
process.env.ADMIN_JWT_ACCESS_SECRET = 'test-admin-jwt-access-secret-0123456789';
// The real GoogleAuthProvider is stubbed in createTestApp; this only satisfies
// env validation at boot.
process.env.GOOGLE_CLIENT_IDS = 'test-client-id';

// Storage: use the in-process console stub (deterministic fake URLs, no network).
process.env.STORAGE_DRIVER = 'console';
process.env.R2_PUBLIC_BASE_URL = 'https://test-cdn.local';

// Skip loading the offline GeoIP DB in tests — the locale e2e covers the device
// and trusted-header paths (the IP path is loopback-only here, i.e. always null).
process.env.GEOIP_ENABLED = 'false';
