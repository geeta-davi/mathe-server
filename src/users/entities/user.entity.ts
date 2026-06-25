import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

export enum UserStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
}

/**
 * A learner who can log in. Identity is asserted by a social IdP (Google first) —
 * there is NO password; the proof is the linked `AuthIdentity` row. Profile
 * fields (`displayName`, `username`, `avatarUrl`) are filled during onboarding.
 *
 * `onboardingCompletedAt` is set both when a username is first claimed AND when
 * the user taps "Skip for now" — so "needs onboarding" can't be derived from
 * `username IS NULL` alone (a skipped user has no username but is done onboarding).
 */
@Index('ux_users_email', ['email'], {
  unique: true,
  where: 'email IS NOT NULL AND deleted_at IS NULL',
})
@Index('ux_users_username', ['username'], {
  unique: true,
  where: 'username IS NOT NULL AND deleted_at IS NULL',
})
@Entity({ name: 'users' })
export class User extends BaseEntity {
  @Column({ type: 'citext', nullable: true })
  email!: string | null;

  @Column({ type: 'boolean', default: false })
  emailVerified!: boolean;

  /** Shown on the leaderboard. Seeded from the IdP's `name` on first login. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  displayName!: string | null;

  /** The @handle. Case-insensitive (citext), unique, null until claimed. */
  @Column({ type: 'citext', nullable: true })
  username!: string | null;

  @Column({ type: 'text', nullable: true })
  avatarUrl!: string | null;

  @Column({
    type: 'enum',
    enum: UserStatus,
    enumName: 'user_status_enum',
    default: UserStatus.ACTIVE,
  })
  status!: UserStatus;

  /**
   * Anonymous "explore as guest" account: a real user keyed by a device identity
   * (`AuthIdentity` provider `device`). Flipped to false when the guest links a
   * social identity (the guest→Google upgrade).
   */
  @Column({ type: 'boolean', default: false })
  isGuest!: boolean;

  /**
   * Paying (ad-free) user. Defaults false; flipped by an in-app purchase or an
   * admin later. When true, the app suppresses ads for this user.
   */
  @Column({ type: 'boolean', default: false })
  isPaid!: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;

  /** Set when the user completes OR skips profile setup. */
  @Column({ type: 'timestamptz', nullable: true })
  onboardingCompletedAt!: Date | null;

  /**
   * ISO 3166-1 alpha-2 country code (e.g. "IN"). Auto-detected at sign-in from the
   * device region, falling back to the request IP. For region targeting.
   */
  @Column({ type: 'varchar', length: 2, nullable: true })
  country!: string | null;

  /**
   * IANA timezone (e.g. "Asia/Kolkata"). Auto-detected from the device at sign-in;
   * lets the notification scheduler send at a sensible local hour.
   */
  @Column({ type: 'varchar', length: 64, nullable: true })
  timezone!: string | null;
}
