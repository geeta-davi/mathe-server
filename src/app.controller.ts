import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('system')
@Controller({ version: VERSION_NEUTRAL })
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Unversioned root — a friendly banner, used as a basic liveness ping. */
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}

/** Versioned health probe — exercises URI versioning + the response envelope. */
@ApiTags('system')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  @Get()
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
