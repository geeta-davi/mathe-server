import { IsString, MaxLength, MinLength } from 'class-validator';
import { LocaleHintsDto } from './locale-hints.dto';

export class GuestLoginDto extends LocaleHintsDto {
  /** A stable, client-generated device id (e.g. a persisted UUID). Not a secret. */
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  deviceId!: string;
}
