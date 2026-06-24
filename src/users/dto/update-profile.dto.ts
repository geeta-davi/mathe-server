import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUrl, Length, Matches } from 'class-validator';
import {
  USERNAME_MAX,
  USERNAME_MIN,
  USERNAME_PATTERN,
} from '../username.rules';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimLower = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Transform(trim)
  @Length(1, 60)
  displayName?: string;

  @IsOptional()
  @IsString()
  @Transform(trimLower)
  @Length(USERNAME_MIN, USERNAME_MAX)
  @Matches(USERNAME_PATTERN, {
    message: 'username may contain only a-z, 0-9 and underscore',
  })
  username?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  avatarUrl?: string;
}
