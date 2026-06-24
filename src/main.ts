import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { applyGlobalConfig } from './config/apply-global-config';
import { setupSwagger } from './config/swagger.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  applyGlobalConfig(app);
  // Graceful shutdown — lets Redis/Postgres connections close cleanly and (in
  // later phases) lets BullMQ workers finish in-flight jobs on SIGTERM/SIGINT.
  app.enableShutdownHooks();
  setupSwagger(app);
  await app.listen(process.env.PORT ?? 4000);
}
void bootstrap();
