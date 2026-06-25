import { Injectable } from '@nestjs/common';
import { GeoIpService, normalizeCountry } from './geoip.service';

/** A timezone is valid iff `Intl.DateTimeFormat` accepts it (throws otherwise). */
function isIanaTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export interface LocaleResolveInput {
  /** Country hint sent by the device (ISO alpha-2). */
  deviceCountry?: string | null;
  /** IANA timezone sent by the device. */
  deviceTimezone?: string | null;
  /** Raw request headers (for the trusted country header). */
  headers?: Record<string, unknown> | null;
  /** Request IP (for the offline GeoIP fallback). */
  ip?: string | null;
}

export interface ResolvedLocale {
  country: string | null;
  timezone: string | null;
}

/**
 * Turns the device hints + request signals into a clean `{ country, timezone }`.
 * Lenient by design: anything invalid resolves to `null` rather than throwing, so
 * a malformed locale hint can never block a sign-in.
 */
@Injectable()
export class LocaleResolverService {
  constructor(private readonly geoip: GeoIpService) {}

  resolve(input: LocaleResolveInput): ResolvedLocale {
    // Country: device region first, then the trusted header, then offline GeoIP.
    const country =
      normalizeCountry(input.deviceCountry) ??
      this.geoip.countryFromHeaders(input.headers) ??
      this.geoip.countryFromIp(input.ip);

    // Timezone is device-only — there is no reliable IP → timezone source.
    const timezone =
      typeof input.deviceTimezone === 'string' &&
      isIanaTimeZone(input.deviceTimezone)
        ? input.deviceTimezone
        : null;

    return { country, timezone };
  }
}
