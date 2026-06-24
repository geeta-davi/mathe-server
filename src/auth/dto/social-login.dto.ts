import { IsString, MinLength } from 'class-validator';

export class SocialLoginDto {
  /** The provider-issued token to verify (e.g. a Google ID token). */
  @IsString()
  @MinLength(1)
  idToken!: string;
}
