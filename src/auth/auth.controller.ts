import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Ip,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiErrorResponse } from '../common/swagger/api-error-response.decorator';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { GuestLoginDto } from './dto/guest-login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { UpgradeGuestDto } from './dto/upgrade-guest.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AuthProviderKey } from './social/auth-provider.enum';
import type { AuthenticatedUser } from './strategies/jwt.strategy';

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Generic social login: `POST /v1/auth/social/google` with `{ idToken }`. */
  @Post('social/:provider')
  @HttpCode(200)
  @ApiErrorResponse({ status: 400, code: 'SOCIAL_PROVIDER_UNSUPPORTED' })
  @ApiErrorResponse({ status: 401, code: 'SOCIAL_TOKEN_INVALID' })
  @ApiErrorResponse({ status: 403, code: 'ACCOUNT_SUSPENDED' })
  social(
    @Param('provider') provider: string,
    @Body() dto: SocialLoginDto,
    @Ip() ip: string,
    @Headers() headers: Record<string, string>,
  ) {
    return this.auth.loginWithProvider(
      provider,
      dto.idToken,
      { ip, userAgent: headers['user-agent'] },
      { country: dto.country, timezone: dto.timezone, headers },
    );
  }

  /** Convenience alias for the first provider. */
  @Post('google')
  @HttpCode(200)
  @ApiErrorResponse({ status: 401, code: 'SOCIAL_TOKEN_INVALID' })
  @ApiErrorResponse({ status: 403, code: 'ACCOUNT_SUSPENDED' })
  google(
    @Body() dto: SocialLoginDto,
    @Ip() ip: string,
    @Headers() headers: Record<string, string>,
  ) {
    return this.auth.loginWithProvider(
      AuthProviderKey.GOOGLE,
      dto.idToken,
      { ip, userAgent: headers['user-agent'] },
      { country: dto.country, timezone: dto.timezone, headers },
    );
  }

  /** "Explore as guest": find-or-create a device-keyed anonymous user. */
  @Post('guest')
  @HttpCode(200)
  guest(
    @Body() dto: GuestLoginDto,
    @Ip() ip: string,
    @Headers() headers: Record<string, string>,
  ) {
    return this.auth.loginAsGuest(
      dto.deviceId,
      { ip, userAgent: headers['user-agent'] },
      { country: dto.country, timezone: dto.timezone, headers },
    );
  }

  /** Upgrade the current guest by linking a social identity (e.g. Google). */
  @Post('guest/upgrade')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiErrorResponse({ status: 409, code: 'NOT_A_GUEST' })
  @ApiErrorResponse({ status: 400, code: 'SOCIAL_PROVIDER_UNSUPPORTED' })
  @ApiErrorResponse({ status: 401, code: 'SOCIAL_TOKEN_INVALID' })
  @ApiErrorResponse({ status: 403, code: 'ACCOUNT_SUSPENDED' })
  upgrade(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpgradeGuestDto,
    @Ip() ip: string,
    @Headers() headers: Record<string, string>,
  ) {
    return this.auth.upgradeGuest(
      user.id,
      user.sessionId,
      dto.provider,
      dto.idToken,
      { ip, userAgent: headers['user-agent'] },
      { country: dto.country, timezone: dto.timezone, headers },
    );
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiErrorResponse({ status: 401, code: 'SESSION_INVALID' })
  refresh(
    @Body() dto: RefreshDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.auth.refresh(dto.refreshToken, { ip, userAgent });
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async logout(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.auth.logout(user.sessionId);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.me(user.id);
  }
}
