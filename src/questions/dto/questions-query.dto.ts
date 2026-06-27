import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { QuestionType } from '../entities/question.entity';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** `GET /admin/questions` query: pagination + optional search/type/level filters. */
export class QuestionsQueryDto extends PaginationQueryDto {
  /** Matches the prompt (case-insensitive). */
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(QuestionType)
  type?: QuestionType;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  level?: number;
}
