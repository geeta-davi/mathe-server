import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvVars } from '../config/env.validation';
import { ConsoleStorageProvider } from './providers/console-storage.provider';
import { R2StorageProvider } from './providers/r2-storage.provider';
import { StorageService } from './storage.service';
import { STORAGE_PROVIDER } from './storage.tokens';

/**
 * Provides the active `StorageProvider` (selected by `STORAGE_DRIVER`) + the
 * `StorageService` facade. Add Apple/other backends by extending the factory.
 */
@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvVars, true>) =>
        config.get('STORAGE_DRIVER', { infer: true }) === 'r2'
          ? new R2StorageProvider(config)
          : new ConsoleStorageProvider(config),
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
