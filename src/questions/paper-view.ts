import { Paper } from './entities/paper.entity';
import { Question } from './entities/question.entity';
import { presentQuestion, type QuestionView } from './question-view';

/** Row shape for the papers list — cheap (no question expansion). */
export interface PaperListView {
  id: string;
  title: string;
  questionCount: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Full paper with its ordered questions expanded (the editor surface). */
export interface PaperDetailView extends PaperListView {
  questionIds: string[];
  questions: QuestionView[];
}

export function presentPaperList(p: Paper): PaperListView {
  return {
    id: p.id,
    title: p.title,
    questionCount: p.questionIds.length,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

/** `questions` must already be ordered to match `p.questionIds`. */
export function presentPaperDetail(
  p: Paper,
  questions: Question[],
): PaperDetailView {
  return {
    ...presentPaperList(p),
    questionIds: p.questionIds,
    questions: questions.map(presentQuestion),
  };
}
