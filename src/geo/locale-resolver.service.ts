import { Injectable } from '@nestjs/common';
import { getTimezone } from 'countries-and-timezones';

const ISO_ALPHA2 = /^[A-Z]{2}$/;

/** Upper-case + validate an ISO 3166-1 alpha-2 code; anything else → null. */
export function normalizeCountry(
  value: string | null | undefined,
): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return ISO_ALPHA2.test(code) ? code : null;
}

/** A timezone is valid iff `Intl.DateTimeFormat` accepts it (throws otherwise). */
function isIanaTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Map an IANA timezone to its primary country (handles legacy aliases like
 *  `Asia/Calcutta` → IN). Unknown/multi-country-less zones → null. */
function countryFromTimezone(tz: string): string | null {
  return normalizeCountry(getTimezone(tz)?.countries?.[0]);
}

export interface LocaleResolveInput {
  /** IANA timezone from the device (the location signal). */
  deviceTimezone?: string | null;
}

export interface ResolvedLocale {
  country: string | null;
  timezone: string | null;
}

/**
 * Turns the device timezone into a clean `{ country, timezone }`.
 *
 * Country is **derived from the timezone** — a reliable signal for where the user
 * actually is. The device's locale region (`getLocales().regionCode`) is
 * intentionally NOT used: it reflects the chosen language (e.g. an `en-GB` browser
 * reports "GB" for a user sitting in India), not their location. The timezone
 * (`Asia/Calcutta`) maps unambiguously to the country (`IN`).
 *
 * Lenient: an invalid/unmappable timezone resolves to `null`, never throws, so a
 * bad hint can't block sign-in.
 */
@Injectable()
export class LocaleResolverService {
  resolve(input: LocaleResolveInput): ResolvedLocale {
    const timezone =
      typeof input.deviceTimezone === 'string' &&
      isIanaTimeZone(input.deviceTimezone)
        ? input.deviceTimezone
        : null;
    const country = timezone ? countryFromTimezone(timezone) : null;
    return { country, timezone };
  }
}
