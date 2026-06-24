import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppException } from '../common/exceptions/app.exception';
import type { EnvVars } from '../config/env.validation';
import type { StorageProvider } from './storage-provider.interface';
import { STORAGE_PROVIDER } from './storage.tokens';
import type { CreateUploadUrlResult } from './storage.types';

/** mime -> default file extension; also the avatar content-type allowlist. */
const ALLOWED_CONTENT_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

@Injectable()
export class StorageService {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly provider: StorageProvider,
    private readonly config: ConfigService<EnvVars, true>,
  ) {}

  /** Build a per-user namespaced key + return a presigned avatar upload URL. */
  createAvatarUploadUrl(
    userId: string,
    contentType: string,
    ext?: string,
  ): Promise<CreateUploadUrlResult> {
    const defaultExt = ALLOWED_CONTENT_TYPES[contentType];
    if (!defaultExt) {
      throw new AppException(
        { code: 'UNSUPPORTED_CONTENT_TYPE', message: 'Unsupported image type' },
        422,
      );
    }
    const finalExt = (ext ?? defaultExt).toLowerCase();
    const key = `avatars/${userId}/${randomUUID()}.${finalExt}`;
    return this.provider.createUploadUrl({ key, contentType });
  }

  /**
   * Validate a client-supplied avatarUrl before persisting: it must point into
   * OUR public bucket, and the object must exist, be an allowlisted image, and
   * be within the max size. Throws `AVATAR_URL_INVALID` otherwise.
   */
  async assertUsableAvatarUrl(url: string): Promise<void> {
    const key = this.keyFromPublicUrl(url);
    if (!key) throw this.invalidAvatar();

    const info = await this.provider.getObjectInfo(key);
    const maxBytes = this.config.get('AVATAR_MAX_BYTES', { infer: true });
    const typeOk = info.contentType
      ? info.contentType in ALLOWED_CONTENT_TYPES
      : true;
    if (
      !info.exists ||
      !typeOk ||
      (info.size != null && info.size > maxBytes)
    ) {
      throw this.invalidAvatar();
    }
  }

  private keyFromPublicUrl(url: string): string | null {
    const base = this.config
      .get('R2_PUBLIC_BASE_URL', { infer: true })
      .replace(/\/+$/, '');
    const prefix = `${base}/`;
    if (!url.startsWith(prefix)) return null;
    const key = url.slice(prefix.length);
    return key.length > 0 ? key : null;
  }

  private invalidAvatar(): AppException {
    return new AppException(
      {
        code: 'AVATAR_URL_INVALID',
        message: 'avatarUrl is not a valid uploaded image',
      },
      422,
    );
  }
}
