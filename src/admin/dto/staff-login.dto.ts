import { Transform } from 'class-transformer';
import { IsEmail, IsString, MinLength } from 'class-validator';

const trimLower = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class StaffLoginDto {
  @IsEmail()
  @Transform(trimLower)
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}
