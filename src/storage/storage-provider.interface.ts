import type {
  CreateUploadUrlInput,
  CreateUploadUrlResult,
  ObjectInfo,
} from './storage.types';

/**
 * A swappable object-storage backend. `R2StorageProvider` (Cloudflare R2) is the
 * real one; `ConsoleStorageProvider` is a deterministic dev/test stub. Selected
 * by `STORAGE_DRIVER` in the storage module factory.
 */
export interface StorageProvider {
  readonly name: 'r2' | 'console';
  /** Presigned direct-upload URL for the given key + content type. */
  createUploadUrl(input: CreateUploadUrlInput): Promise<CreateUploadUrlResult>;
  /** HEAD the object (existence/size/type) — used to verify before persisting. */
  getObjectInfo(key: string): Promise<ObjectInfo>;
  publicUrlForKey(key: string): string;
}
