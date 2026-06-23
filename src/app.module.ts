import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController, HealthController } from './app.controller';
import { AppService } from './app.service';
import { LoggerModule } from './common/logger/logger.module';
import { ClsConfigModule } from './config/cls.config';
import { envValidationSchema } from './config/env.validation';
import { HttpModule } from './config/http.config';
import { DatabaseModule } from './database/database.module';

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
    // Redis and the feature modules (auth, admin, learn, streaks, notifications,
    // battle) are added in later passes — see ../CLAUDE.md roadmap.
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
