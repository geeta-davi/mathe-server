import { Module } from '@nestjs/common';
import { GeoIpService } from './geoip.service';
import { LocaleResolverService } from './locale-resolver.service';

/**
 * Geo/locale utilities: validate device locale hints and derive a country from the
 * request IP when the device didn't send one. Imported by `AuthModule`.
 */
@Module({
  providers: [GeoIpService, LocaleResolverService],
  exports: [LocaleResolverService, GeoIpService],
})
export class GeoModule {}
