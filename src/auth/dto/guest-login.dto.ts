import { IsString, MaxLength, MinLength } from 'class-validator';

export class GuestLoginDto {
  /** A stable, client-generated device id (e.g. a persisted UUID). Not a secret. */
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  deviceId!: string;
}
