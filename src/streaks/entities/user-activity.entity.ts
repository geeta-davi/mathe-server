import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

/**
 * One row per user per local day they played, holding that day's games count.
 * Rows are sparse (only active days exist) and never soft-deleted, so the
 * `(user_id, activity_date)` unique index is plain (no `deleted_at` predicate);
 * it also backs the date-range scan used to fetch a month window.
 */
@Index('ux_user_activities_user_date', ['userId', 'activityDate'], {
  unique: true,
})
@Entity({ name: 'user_activities' })
export class UserActivity extends BaseEntity {
  @Column({ type: 'uuid' })
  userId!: string;

  /** The user's LOCAL day (no time), `YYYY-MM-DD`. */
  @Column({ type: 'date' })
  activityDate!: string;

  /** Games played on this day. */
  @Column({ type: 'int', default: 0 })
  gameCount!: number;
}
