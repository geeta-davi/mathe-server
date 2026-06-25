import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

/**
 * An admin-authored "paper": a named, ordered set of questions. `questionIds` holds
 * the member question ids in presentation order.
 *
 * Stored as a jsonb id list for now (simplest); a `paper_questions` join table can
 * replace it later if per-question, per-paper metadata (points, position) is needed.
 */
@Entity({ name: 'papers' })
export class Paper extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  title!: string;

  /** Ordered question ids that make up this paper. */
  @Column({ type: 'jsonb' })
  questionIds!: string[];
}
