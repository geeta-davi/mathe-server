import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';
import { AuthProviderKey } from '../social/auth-provider.enum';

/**
 * A social account linked to a user. One user can link many providers; login is
 * "find-or-create by (provider, providerUserId)". The partial-unique index on
 * that pair is the race arbiter when two first-logins land at once.
 */
@Index('ux_auth_identity_provider_subject', ['provider', 'providerUserId'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Index('ix_auth_identity_user', ['userId'])
@Entity({ name: 'auth_identities' })
export class AuthIdentity extends BaseEntity {
  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({
    type: 'enum',
    enum: AuthProviderKey,
    enumName: 'auth_provider_enum',
  })
  provider!: AuthProviderKey;

  /** The IdP's stable subject id (Google `sub`). */
  @Column({ type: 'varchar', length: 255 })
  providerUserId!: string;

  @Column({ type: 'varchar', nullable: true })
  email!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  displayName!: string | null;

  @Column({ type: 'varchar', nullable: true })
  avatarUrl!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;
}
