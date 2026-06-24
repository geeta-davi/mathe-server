import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvVars } from '../../config/env.validation';
import type { StorageProvider } from '../storage-provider.interface';
import type {
  CreateUploadUrlInput,
  CreateUploadUrlResult,
  ObjectInfo,
} from '../storage.types';

/**
 * Dev/test storage stub — deterministic fake URLs, no network. Returns a
 * `publicUrl` under `R2_PUBLIC_BASE_URL` so the avatar origin-check + HEAD-verify
 * pass deterministically in e2e without touching Cloudflare.
 */
@Injectable()
export class ConsoleStorageProvider implements StorageProvider {
  readonly name = 'console' as const;
  private readonly publicBase: string;
  private readonly ttl: number;

  constructor(config: ConfigService<EnvVars, true>) {
    this.publicBase = config.get('R2_PUBLIC_BASE_URL', { infer: true });
    this.ttl = config.get('R2_UPLOAD_URL_TTL_SECONDS', { infer: true });
  }

  createUploadUrl({
    key,
  }: CreateUploadUrlInput): Promise<CreateUploadUrlResult> {
    const base = this.publicBase.replace(/\/+$/, '');
    return Promise.resolve({
      uploadUrl: `${base}/__upload/${key}`,
      publicUrl: `${base}/${key}`,
      key,
      expiresInSeconds: this.ttl,
    });
  }

  getObjectInfo(): Promise<ObjectInfo> {
    return Promise.resolve({
      exists: true,
      size: 1024,
      contentType: 'image/png',
    });
  }

  publicUrlForKey(key: string): string {
    return `${this.publicBase.replace(/\/+$/, '')}/${key}`;
  }
}
