import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Optional device locale hints sent on login (from `expo-localization`). Validation
 * here is intentionally LOOSE — type + a length cap only. The real ISO/IANA checks
 * happen in `LocaleResolverService`, which silently drops invalid values so a bad
 * hint never 400s a sign-in. Login DTOs extend this.
 */
export class LocaleHintsDto {
  /** Device region, e.g. "IN" (ISO 3166-1 alpha-2). */
  @IsOptional()
  @IsString()
  @MaxLength(8)
  country?: string;

  /** Device IANA timezone, e.g. "Asia/Kolkata". */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
