import { IsString, MinLength } from 'class-validator';
import { LocaleHintsDto } from './locale-hints.dto';

export class UpgradeGuestDto extends LocaleHintsDto {
  /** The social provider to link, e.g. `google`. */
  @IsString()
  @MinLength(1)
  provider!: string;

  /** The provider-issued token to verify (e.g. a Google ID token). */
  @IsString()
  @MinLength(1)
  idToken!: string;
}
