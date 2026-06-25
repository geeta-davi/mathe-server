import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

export enum StaffStatus {
  /** Invited but no password set yet — cannot log in. */
  INVITED = 'invited',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
}

/**
 * A platform-staff member (admin dashboard user). Separate from end-user `User`:
 * invite-only (no self-signup) and password-backed (Argon2id). Email is
 * citext-unique. There is a single kind of staff — an admin — so no role column.
 */
@Index('ux_platform_staff_email', ['email'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Entity({ name: 'platform_staff' })
export class PlatformStaff extends BaseEntity {
  @Column({ type: 'citext' })
  email!: string;

  /** Argon2id hash; null until an invited staff member sets their password. */
  @Column({ type: 'varchar', nullable: true })
  passwordHash!: string | null;

  @Column({ type: 'varchar', length: 120 })
  fullName!: string;

  @Column({
    type: 'enum',
    enum: StaffStatus,
    enumName: 'staff_status_enum',
    default: StaffStatus.ACTIVE,
  })
  status!: StaffStatus;

  /** SHA-256 of the one-time invite token; null once accepted. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  inviteTokenHash!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  inviteExpiresAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;
}
