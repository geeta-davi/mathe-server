import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppConfigService } from './app-config.service';
import { presentPublicAppConfig } from './app-config-view';

/**
 * Public, unauthenticated read of the client config. The mobile app hits this on
 * boot / foreground to decide whether it must force an update.
 */
@ApiTags('app-config')
@Controller({ path: 'app-config', version: '1' })
export class AppConfigController {
  constructor(private readonly appConfig: AppConfigService) {}

  @Get()
  async get() {
    return presentPublicAppConfig(await this.appConfig.getConfig());
  }
}
