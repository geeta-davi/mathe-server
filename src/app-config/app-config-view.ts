import { AppConfig } from './entities/app-config.entity';

/** What the mobile app needs to run its force-update gate. No secrets — public. */
export interface PublicAppConfigView {
  minIosVersion: string;
  minAndroidVersion: string;
  iosStoreUrl: string | null;
  androidStoreUrl: string | null;
}

/** Admin-facing shape — the public fields plus when it was last changed. */
export interface AdminAppConfigView extends PublicAppConfigView {
  updatedAt: Date;
}

export function presentPublicAppConfig(c: AppConfig): PublicAppConfigView {
  return {
    minIosVersion: c.minIosVersion,
    minAndroidVersion: c.minAndroidVersion,
    iosStoreUrl: c.iosStoreUrl,
    androidStoreUrl: c.androidStoreUrl,
  };
}

export function presentAdminAppConfig(c: AppConfig): AdminAppConfigView {
  return { ...presentPublicAppConfig(c), updatedAt: c.updatedAt };
}
