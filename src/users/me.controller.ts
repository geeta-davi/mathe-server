import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { ApiErrorResponse } from '../common/swagger/api-error-response.decorator';
import { StorageService } from '../storage/storage.service';
import { CreateAvatarUploadUrlDto } from './dto/create-avatar-upload-url.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { presentUser } from './user-profile';
import { UsersService } from './users.service';

@ApiTags('me')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'me', version: '1' })
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  async me(@CurrentUser() user: AuthenticatedUser) {
    return presentUser(await this.users.getById(user.id));
  }

  @Patch('profile')
  @ApiErrorResponse({ status: 409, code: 'USERNAME_TAKEN' })
  @ApiErrorResponse({ status: 409, code: 'USERNAME_ALREADY_SET' })
  @ApiErrorResponse({ status: 422, code: 'USERNAME_RESERVED' })
  @ApiErrorResponse({ status: 422, code: 'AVATAR_URL_INVALID' })
  async updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return presentUser(await this.users.updateProfile(user.id, dto));
  }

  /** "Skip for now": finish onboarding without claiming a username. */
  @Post('onboarding/skip')
  @HttpCode(200)
  async skipOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return presentUser(await this.users.skipOnboarding(user.id));
  }

  @Post('avatar/upload-url')
  @HttpCode(200)
  @ApiErrorResponse({ status: 422, code: 'UNSUPPORTED_CONTENT_TYPE' })
  createAvatarUploadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAvatarUploadUrlDto,
  ) {
    return this.storage.createAvatarUploadUrl(
      user.id,
      dto.contentType,
      dto.ext,
    );
  }
}
