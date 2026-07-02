import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';
import { AppConfig } from './entities/app-config.entity';

/**
 * Reads/writes the singleton {@link AppConfig} row. There is no create/delete API —
 * the row is auto-provisioned on first read, so callers always get a config back.
 */
@Injectable()
export class AppConfigService {
  constructor(
    @InjectRepository(AppConfig)
    private readonly repo: Repository<AppConfig>,
  ) {}

  /** The single config row, creating the default one on first ever read. */
  async getConfig(): Promise<AppConfig> {
    const existing = await this.repo.findOne({
      where: {},
      order: { createdAt: 'ASC' },
    });
    if (existing) return existing;
    return this.repo.save(this.repo.create());
  }

  /** Patch the singleton with the provided fields (undefined fields untouched). */
  async updateConfig(dto: UpdateAppConfigDto): Promise<AppConfig> {
    const config = await this.getConfig();
    if (dto.minIosVersion !== undefined)
      config.minIosVersion = dto.minIosVersion;
    if (dto.minAndroidVersion !== undefined)
      config.minAndroidVersion = dto.minAndroidVersion;
    if (dto.iosStoreUrl !== undefined)
      config.iosStoreUrl = dto.iosStoreUrl || null;
    if (dto.androidStoreUrl !== undefined)
      config.androidStoreUrl = dto.androidStoreUrl || null;
    return this.repo.save(config);
  }
}
