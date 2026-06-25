import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Optional device locale hints sent on login (from `expo-localization`). Validation
 * here is intentionally LOOSE — type + a length cap only; `LocaleResolverService`
 * does the real work and silently drops invalid values so a bad hint never 400s a
 * sign-in. Login DTOs extend this.
 *
 * NOTE: `country` is accepted for backward-compat but the server IGNORES it — it
 * derives the country from `timezone` (a reliable location signal), because the
 * device's locale region reflects language, not where the user is.
 */
export class LocaleHintsDto {
  /** Device locale region, e.g. "GB". Accepted but ignored (see note above). */
  @IsOptional()
  @IsString()
  @MaxLength(8)
  country?: string;

  /** Device IANA timezone, e.g. "Asia/Kolkata". The country is derived from this. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
