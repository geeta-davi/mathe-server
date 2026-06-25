import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { seedBootstrapStaff } from './bootstrap-staff.seed';

/**
 * Idempotent database seeder. Boots the app as a standalone context (no HTTP) to
 * reuse the real repositories + services. Safe to re-run. Invoke: `npm run db:seed`.
 */
async function run(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const createdStaff = await seedBootstrapStaff(app);

    console.log(
      createdStaff
        ? 'Seed complete: bootstrap SUPER_ADMIN created.'
        : 'Seed complete: no changes.',
    );
  } finally {
    await app.close();
  }
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
