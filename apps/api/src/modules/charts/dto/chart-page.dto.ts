import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

// GET /api/charts/<chart>?page=2. Capped, so nobody can fill Redis with endless pages
export class ChartPageDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  page: number = 1;
}
