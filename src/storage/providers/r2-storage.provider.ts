import {
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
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
 * Cloudflare R2 via the S3-compatible API. Presigned PUT lets the client upload
 * directly to R2 (bypassing our API). Pinning `ContentType` in the signed command
 * means R2 rejects a mismatched upload (403) — the one crypto-enforced constraint
 * (R2 can't enforce max size on a presigned PUT; we HEAD-verify size on persist).
 */
@Injectable()
export class R2StorageProvider implements StorageProvider {
  readonly name = 'r2' as const;
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly ttl: number;
  private readonly publicBase: string;

  constructor(config: ConfigService<EnvVars, true>) {
    const accountId = config.get('R2_ACCOUNT_ID', { infer: true })!;
    this.bucket = config.get('R2_BUCKET', { infer: true })!;
    this.ttl = config.get('R2_UPLOAD_URL_TTL_SECONDS', { infer: true });
    this.publicBase = config.get('R2_PUBLIC_BASE_URL', { infer: true });
    this.s3 = new S3Client({
      region: 'auto', // required by the SDK, ignored by R2
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.get('R2_ACCESS_KEY_ID', { infer: true }),
        secretAccessKey: config.get('R2_SECRET_ACCESS_KEY', { infer: true }),
      },
    });
  }

  async createUploadUrl({
    key,
    contentType,
  }: CreateUploadUrlInput): Promise<CreateUploadUrlResult> {
    const uploadUrl = await getSignedUrl(
      this.s3,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
      { expiresIn: this.ttl },
    );
    return {
      uploadUrl,
      publicUrl: this.publicUrlForKey(key),
      key,
      expiresInSeconds: this.ttl,
    };
  }

  async getObjectInfo(key: string): Promise<ObjectInfo> {
    try {
      const head = await this.s3.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return {
        exists: true,
        size: head.ContentLength,
        contentType: head.ContentType,
      };
    } catch {
      return { exists: false };
    }
  }

  publicUrlForKey(key: string): string {
    return `${this.publicBase.replace(/\/+$/, '')}/${key}`;
  }
}
