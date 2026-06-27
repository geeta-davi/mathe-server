import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { seedBootstrapStaff } from './bootstrap-staff.seed';
import { seedContent } from './content.seed';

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
    const content = await seedContent(app);

    const parts: string[] = [];
    if (createdStaff) parts.push('bootstrap admin');
    if (content.created) {
      parts.push(`${content.questions} questions`, `${content.papers} papers`);
    }
    console.log(
      parts.length
        ? `Seed complete: ${parts.join(' + ')} created.`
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
