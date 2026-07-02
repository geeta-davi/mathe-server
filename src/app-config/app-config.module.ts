import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminModule } from '../admin/admin.module';
import { AdminAppConfigController } from './admin-app-config.controller';
import { AppConfigController } from './app-config.controller';
import { AppConfigService } from './app-config.service';
import { AppConfig } from './entities/app-config.entity';

/**
 * Platform app config (force-update gate). Exposes a public read endpoint for the
 * mobile client plus a staff-only editor — AdminModule provides the staff guard.
 */
@Module({
  imports: [TypeOrmModule.forFeature([AppConfig]), AdminModule],
  controllers: [AppConfigController, AdminAppConfigController],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
