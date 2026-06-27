import { Transform } from 'class-transformer';
import { IsArray, IsString, IsUUID, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePaperDto {
  @IsString()
  @Transform(trim)
  @Length(1, 120)
  title!: string;

  /** Ordered member question ids. May be empty (a draft paper); the service
   *  verifies every id exists. */
  @IsArray()
  @IsUUID('4', { each: true })
  questionIds!: string[];
}
