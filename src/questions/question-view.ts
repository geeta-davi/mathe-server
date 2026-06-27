import { Question, QuestionType } from './entities/question.entity';

/** Admin-facing shape of a question. The entity carries no secrets, so this is a
 *  straight projection (kept explicit so the API contract is stable). */
export interface QuestionView {
  id: string;
  prompt: string;
  type: QuestionType;
  level: number;
  options: string[] | null;
  answer: string;
  solution: string | null;
  trickId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function presentQuestion(q: Question): QuestionView {
  return {
    id: q.id,
    prompt: q.prompt,
    type: q.type,
    level: q.level,
    options: q.options,
    answer: q.answer,
    solution: q.solution,
    trickId: q.trickId,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };
}
