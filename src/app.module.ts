import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController, HealthController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { LoggerModule } from './common/logger/logger.module';
import { ClsConfigModule } from './config/cls.config';
import { envValidationSchema } from './config/env.validation';
import { HttpModule } from './config/http.config';
import { DatabaseModule } from './database/database.module';
import { RedisModule } from './redis/redis.module';
import { SecurityModule } from './security/security.module';
import { SessionsModule } from './sessions/sessions.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validationSchema: envValidationSchema,
    }),
    // --- Infrastructure foundation ---
    DatabaseModule,
    ClsConfigModule,
    LoggerModule,
    HttpModule,
    RedisModule,
    SecurityModule,
    SessionsModule,
    StorageModule,
    // --- Onboarding: end-user social auth + profile ---
    UsersModule,
    AuthModule,
    // Feature modules (learn, streaks, notifications, battle) are added later.
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
