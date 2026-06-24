import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

const trimLower = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class CheckUsernameDto {
  @IsString()
  @IsNotEmpty()
  @Transform(trimLower)
  username!: string;
}
