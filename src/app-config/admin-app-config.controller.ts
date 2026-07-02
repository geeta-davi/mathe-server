import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StaffAuth } from '../admin/decorators/staff-auth.decorator';
import { AppConfigService } from './app-config.service';
import { presentAdminAppConfig } from './app-config-view';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';

/**
 * Admin editor for the platform app config. Patching the minimum versions here is
 * what triggers a forced update on older clients. Staff JWT only.
 */
@ApiTags('admin-app-config')
@StaffAuth()
@Controller({ path: 'admin/app-config', version: '1' })
export class AdminAppConfigController {
  constructor(private readonly appConfig: AppConfigService) {}

  @Get()
  async get() {
    return presentAdminAppConfig(await this.appConfig.getConfig());
  }

  @Patch()
  async update(@Body() dto: UpdateAppConfigDto) {
    return presentAdminAppConfig(await this.appConfig.updateConfig(dto));
  }
}
