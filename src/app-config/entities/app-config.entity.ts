import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

/**
 * Platform-wide client configuration — a **single row** (a singleton). It drives
 * the mobile app's force-update gate: the app fetches this on boot / foreground
 * and, if its own version is below the minimum for its platform, blocks itself and
 * points the user at the store.
 *
 * Editing this row (from the admin dashboard) is how a forced update is triggered —
 * no server redeploy required. `AppConfigService.getConfig()` creates the default
 * row on first read, so the table is never empty in practice.
 */
@Entity({ name: 'app_config' })
export class AppConfig extends BaseEntity {
  /** Minimum iOS app version (semver `x.y.z`) allowed to run; older → force update. */
  @Column({ type: 'varchar', length: 20, default: '1.0.0' })
  minIosVersion!: string;

  /** Minimum Android app version (semver `x.y.z`) allowed to run; older → force update. */
  @Column({ type: 'varchar', length: 20, default: '1.0.0' })
  minAndroidVersion!: string;

  /** App Store URL the "Update Now" button opens on iOS (null until published). */
  @Column({ type: 'varchar', length: 500, nullable: true })
  iosStoreUrl!: string | null;

  /** Play Store URL the "Update Now" button opens on Android (null → client fallback). */
  @Column({ type: 'varchar', length: 500, nullable: true })
  androidStoreUrl!: string | null;
}
