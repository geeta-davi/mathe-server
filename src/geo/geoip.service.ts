import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as geoip from 'geoip-lite';
import { AppLogger } from '../common/logger/app-logger.service';
import type { EnvVars } from '../config/env.validation';

const ISO_ALPHA2 = /^[A-Z]{2}$/;

/** Upper-case + validate an ISO 3166-1 alpha-2 code; anything else → null. */
export function normalizeCountry(
  value: string | null | undefined,
): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return ISO_ALPHA2.test(code) ? code : null;
}

/** Drop an IPv6-mapped IPv4 prefix so geoip-lite can resolve it (`::ffff:1.2.3.4`). */
function unmapIp(ip: string): string {
  return ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip;
}

/**
 * Country detection from the request, used only as a FALLBACK when the device
 * didn't send a region. Two sources, cheapest first:
 *   1. a trusted proxy header (e.g. Cloudflare `cf-ipcountry`), and
 *   2. an offline GeoIP lookup (`geoip-lite`, bundled MaxMind data — no network,
 *      no API key). Loopback / private / unknown IPs resolve to `null`.
 */
@Injectable()
export class GeoIpService {
  private readonly headerName: string;
  private readonly enabled: boolean;

  constructor(
    config: ConfigService<EnvVars, true>,
    private readonly logger: AppLogger,
  ) {
    this.headerName = config
      .get('GEOIP_COUNTRY_HEADER', { infer: true })
      .toLowerCase();
    this.enabled = config.get('GEOIP_ENABLED', { infer: true });
  }

  /** Country from the configured trusted proxy header, validated. */
  countryFromHeaders(
    headers: Record<string, unknown> | null | undefined,
  ): string | null {
    if (!headers) return null;
    const raw = headers[this.headerName] as string | string[] | undefined;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return normalizeCountry(value ?? null);
  }

  /** Offline IP → country. Disabled, missing, or unresolved → null. */
  countryFromIp(ip: string | null | undefined): string | null {
    if (!this.enabled || !ip) return null;
    try {
      const hit = geoip.lookup(unmapIp(ip));
      return normalizeCountry(hit?.country);
    } catch {
      this.logger.warn({ event: 'geoip.lookup_failed', ip }, 'GeoIp');
      return null;
    }
  }
}
