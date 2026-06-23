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
