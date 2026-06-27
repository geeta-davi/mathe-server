import { Transform } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { QuestionType } from '../entities/question.entity';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateQuestionDto {
  /** The question text shown to the player. */
  @IsString()
  @Transform(trim)
  @MinLength(1)
  prompt!: string;

  @IsEnum(QuestionType)
  type!: QuestionType;

  /** Difficulty 0 (easiest) … 10 (hardest). */
  @IsInt()
  @Min(0)
  @Max(10)
  level!: number;

  /** Choices for an `option` question. Required + canonical answer must be one
   *  of them (enforced in the service); ignored for true_false / input. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Length(1, 200, { each: true })
  options?: string[];

  /** The canonical correct answer (an option, "true"/"false", or the input value). */
  @IsString()
  @Transform(trim)
  @Length(1, 255)
  answer!: string;

  /** Optional worked solution / explanation. */
  @IsOptional()
  @IsString()
  solution?: string;

  /** Optional link to the math trick this question drills (Trick lands later). */
  @IsOptional()
  @IsUUID()
  trickId?: string;
}
