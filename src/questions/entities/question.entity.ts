import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

export enum QuestionType {
  /** Multiple choice — `options` holds the choices the client renders. */
  OPTION = 'option',
  /** True / false. */
  TRUE_FALSE = 'true_false',
  /** Free typed input (e.g. the number the player solves to). */
  INPUT = 'input',
}

/**
 * A single solvable question, authored by the admin team. It carries its own
 * difficulty `level` (0–10), its `type` (option / true-false / input), the
 * `options` to show (for the option type), the canonical `answer`, an optional
 * worked `solution`, and an optional link to the math trick it drills.
 *
 * The Learn `Trick` model lands later, so `trickId` is a plain nullable reference
 * (no FK constraint yet) — "if a question is associated with a trick, attach it".
 */
@Entity({ name: 'questions' })
export class Question extends BaseEntity {
  /** The question text shown to the player. */
  @Column({ type: 'text' })
  prompt!: string;

  @Column({
    type: 'enum',
    enum: QuestionType,
    enumName: 'question_type_enum',
    default: QuestionType.INPUT,
  })
  type!: QuestionType;

  /** Difficulty 0 (easiest) … 10 (hardest). */
  @Column({ type: 'smallint', default: 0 })
  level!: number;

  /** Choices for an `option` question; null for true-false / input. */
  @Column({ type: 'jsonb', nullable: true })
  options!: string[] | null;

  /** The canonical correct answer (an option, "true"/"false", or the input value). */
  @Column({ type: 'varchar', length: 255 })
  answer!: string;

  /** Optional worked solution / explanation. */
  @Column({ type: 'text', nullable: true })
  solution!: string | null;

  /** Optional link to the math trick this question drills (FK to Trick once Learn exists). */
  @Column({ type: 'uuid', nullable: true })
  trickId!: string | null;
}
