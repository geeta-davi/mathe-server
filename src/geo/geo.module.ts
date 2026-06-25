import { Module } from '@nestjs/common';
import { LocaleResolverService } from './locale-resolver.service';

/**
 * Geo/locale utilities: validate the device's locale hints (country + timezone).
 * Imported by `AuthModule`.
 */
@Module({
  providers: [LocaleResolverService],
  exports: [LocaleResolverService],
})
export class GeoModule {}
