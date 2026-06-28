import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

/**
 * Activity is paginated by MONTH WINDOWS, not row offsets: `page` 1 is the most
 * recent `monthsPerPage` months, `page` 2 the previous window, etc. (`pageSize`
 * from the base DTO is unused here.)
 */
export class ActivityQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  monthsPerPage: number = 3;
}
