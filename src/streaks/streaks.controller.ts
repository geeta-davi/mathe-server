import {
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { ActivityQueryDto } from './dto/activity-query.dto';
import { StreaksService } from './streaks.service';

@ApiTags('streaks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'streaks', version: '1' })
export class StreaksController {
  constructor(private readonly streaks: StreaksService) {}

  /** Record one game played today; returns the refreshed summary. */
  @Post('record')
  @HttpCode(200)
  record(@CurrentUser() user: AuthenticatedUser) {
    return this.streaks.record(user.id);
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.streaks.getSummary(user.id);
  }

  /** A month-window page of per-day activity (page 1 = most recent months). */
  @Get('activity')
  activity(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ActivityQueryDto,
  ) {
    return this.streaks.getActivity(user.id, query);
  }
}
