export interface CreateUploadUrlInput {
  /** Server-built, namespaced object key (never client-supplied). */
  key: string;
  contentType: string;
}

export interface CreateUploadUrlResult {
  /** Presigned PUT URL the client uploads bytes to (short TTL). */
  uploadUrl: string;
  /** Public/CDN URL to persist as the avatar once uploaded. */
  publicUrl: string;
  key: string;
  expiresInSeconds: number;
}

export interface ObjectInfo {
  exists: boolean;
  size?: number;
  contentType?: string;
}
