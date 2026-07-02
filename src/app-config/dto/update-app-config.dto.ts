import { Transform } from 'class-transformer';
import { IsOptional, IsUrl, Matches, ValidateIf } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Semver `major.minor.patch` (matches the shape of Expo's `app.json` version). */
const SEMVER = /^\d+\.\d+\.\d+$/;

/**
 * Partial update of the singleton app config. Every field is optional so the admin
 * can patch just the minimums, just the store URLs, etc. Store URLs accept `null`
 * to clear them (fall back to the client's default link).
 */
export class UpdateAppConfigDto {
  @IsOptional()
  @Transform(trim)
  @Matches(SEMVER, { message: 'minIosVersion must be a semver like 1.2.3' })
  minIosVersion?: string;

  @IsOptional()
  @Transform(trim)
  @Matches(SEMVER, { message: 'minAndroidVersion must be a semver like 1.2.3' })
  minAndroidVersion?: string;

  @IsOptional()
  @Transform(trim)
  @ValidateIf((_, value) => value !== null && value !== '')
  @IsUrl({ require_protocol: true })
  iosStoreUrl?: string | null;

  @IsOptional()
  @Transform(trim)
  @ValidateIf((_, value) => value !== null && value !== '')
  @IsUrl({ require_protocol: true })
  androidStoreUrl?: string | null;
}
