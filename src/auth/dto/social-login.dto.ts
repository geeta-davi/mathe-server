import { IsString, MinLength } from 'class-validator';
import { LocaleHintsDto } from './locale-hints.dto';

export class SocialLoginDto extends LocaleHintsDto {
  /** The provider-issued token to verify (e.g. a Google ID token). */
  @IsString()
  @MinLength(1)
  idToken!: string;
}
