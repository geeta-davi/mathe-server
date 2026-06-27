import { INestApplicationContext } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Paper } from '../../questions/entities/paper.entity';
import { QuestionType } from '../../questions/entities/question.entity';
import { PapersService } from '../../questions/papers.service';
import { QuestionsService } from '../../questions/questions.service';

const SPRINT_TITLE = 'Mental Math — Sprint (12)';
const STANDARD_TITLE = 'Mental Math — Standard (20)';

/** A question to seed — structurally a CreateQuestionDto. */
interface SeedQuestion {
  prompt: string;
  type: QuestionType;
  level: number;
  options?: string[];
  answer: string;
  solution?: string;
}

/* ----------------------- deterministic generators ----------------------- */
// Fixed operands (no randomness) so re-runs are identical and answers are
// computed here — never mistyped.

const input = (
  prompt: string,
  answer: number,
  level: number,
  solution: string,
): SeedQuestion => ({
  prompt,
  type: QuestionType.INPUT,
  level,
  answer: String(answer),
  solution,
});

const times11 = (n: number): SeedQuestion =>
  input(
    `${n} × 11 = ?`,
    n * 11,
    n < 50 ? 2 : 3,
    'Multiply by 11: write the outer digits and insert the running sums of adjacent digits (carry as needed).',
  );

const squareEnding5 = (n: number): SeedQuestion => {
  const t = (n - 5) / 10;
  return input(
    `${n}² = ?`,
    n * n,
    n <= 95 ? 4 : 5,
    `Numbers ending in 5: ${t}×${t + 1} = ${t * (t + 1)}, then append 25 → ${n * n}.`,
  );
};

const percentage = (p: number, of: number): SeedQuestion =>
  input(
    `What is ${p}% of ${of}?`,
    (p * of) / 100,
    4,
    `${p}% of ${of} = ${of} × ${p} ÷ 100. Tip: 10% = ${of}/10, then scale.`,
  );

const times5 = (n: number): SeedQuestion =>
  input(`${n} × 5 = ?`, n * 5, 1, '×5 = ×10 then halve (or halve then ×10).');

const times9 = (n: number): SeedQuestion =>
  input(`${n} × 9 = ?`, n * 9, 2, '×9 = ×10 minus the number.');

const times25 = (n: number): SeedQuestion =>
  input(`${n} × 25 = ?`, n * 25, 3, '×25 = ×100 then ÷4.');

const doubling = (n: number): SeedQuestion =>
  input(
    `Double ${n}`,
    n * 2,
    2,
    'Double each place value, carrying as you go.',
  );

const addSub = (a: number, b: number): SeedQuestion =>
  input(
    `${a} + ${b} = ?`,
    a + b,
    a > 99 || b > 99 ? 5 : 4,
    'Round one number to a friendly value, add, then adjust by the difference.',
  );

const trueFalse = (
  prompt: string,
  correct: boolean,
  level: number,
): SeedQuestion => ({
  prompt: `${prompt} — true or false?`,
  type: QuestionType.TRUE_FALSE,
  level,
  answer: correct ? 'true' : 'false',
  solution: 'Verify with the matching mental-math shortcut.',
});

const optionQ = (
  prompt: string,
  correct: number,
  distractors: number[],
  level: number,
  solution: string,
): SeedQuestion => ({
  prompt,
  type: QuestionType.OPTION,
  level,
  // Correct first, then distractors — order doesn't affect correctness.
  options: [correct, ...distractors].map(String),
  answer: String(correct),
  solution,
});

/** Build the full ~100-question bank, grouped by trick. */
function buildBank(): SeedQuestion[] {
  const bank: SeedQuestion[] = [];

  // 16 × ×11
  [13, 17, 23, 34, 42, 45, 52, 61, 63, 72, 18, 27, 36, 81, 99, 24].forEach(
    (n) => bank.push(times11(n)),
  );
  // 12 × squares ending in 5
  [15, 25, 35, 45, 55, 65, 75, 85, 95, 105, 115, 125].forEach((n) =>
    bank.push(squareEnding5(n)),
  );
  // 12 × percentages (all integer results)
  (
    [
      [10, 240],
      [20, 150],
      [25, 80],
      [5, 300],
      [50, 46],
      [15, 200],
      [30, 90],
      [40, 250],
      [75, 80],
      [12, 50],
      [60, 45],
      [8, 150],
    ] as [number, number][]
  ).forEach(([p, of]) => bank.push(percentage(p, of)));
  // 8 × ×5
  [24, 48, 86, 124, 38, 46, 72, 94].forEach((n) => bank.push(times5(n)));
  // 8 × ×9
  [7, 13, 26, 34, 48, 53, 67, 88].forEach((n) => bank.push(times9(n)));
  // 6 × ×25
  [16, 24, 36, 48, 12, 84].forEach((n) => bank.push(times25(n)));
  // 6 × doubling
  [384, 256, 475, 638, 729, 512].forEach((n) => bank.push(doubling(n)));
  // 8 × add (near-100 / 3-digit)
  (
    [
      [97, 48],
      [396, 205],
      [88, 67],
      [145, 278],
      [503, 289],
      [76, 99],
      [640, 275],
      [198, 57],
    ] as [number, number][]
  ).forEach(([a, b]) => bank.push(addSub(a, b)));

  // 12 × true/false (alternating, all verified by construction)
  bank.push(
    trueFalse('47 × 11 = 517', true, 3),
    trueFalse('35² = 1225', true, 4),
    trueFalse('25 × 25 = 600', false, 4),
    trueFalse('15% of 200 = 30', true, 3),
    trueFalse('63 × 9 = 567', true, 2),
    trueFalse('85² = 7000', false, 5),
    trueFalse('12 × 25 = 300', true, 3),
    trueFalse('20% of 250 = 60', false, 4),
    trueFalse('99 × 11 = 1089', true, 3),
    trueFalse('Double 638 = 1276', true, 2),
    trueFalse('75² = 5625', true, 5),
    trueFalse('40% of 250 = 90', false, 4),
  );

  // 12 × multiple choice (correct + near-miss distractors)
  bank.push(
    optionQ(
      'What is 65²?',
      4225,
      [4025, 4200, 4625],
      5,
      'Ends-in-5 trick: 6×7=42 → 4225.',
    ),
    optionQ(
      'What is 20% of 350?',
      70,
      [60, 80, 35],
      4,
      '10% of 350 = 35, double it.',
    ),
    optionQ('What is 72 × 11?', 792, [782, 882, 7012], 3, '7|(7+2)|2 = 792.'),
    optionQ('What is 45²?', 2025, [2005, 1625, 2225], 4, '4×5=20 → 2025.'),
    optionQ('What is 86 × 5?', 430, [420, 215, 4300], 2, '86/2=43, ×10 = 430.'),
    optionQ(
      'What is 25% of 80?',
      20,
      [25, 16, 40],
      3,
      '25% = a quarter → 80/4.',
    ),
    optionQ('What is 53 × 9?', 477, [467, 487, 530], 3, '53×10=530, minus 53.'),
    optionQ('What is 95²?', 9025, [9000, 8125, 9225], 6, '9×10=90 → 9025.'),
    optionQ('What is 50% of 46?', 23, [22, 24, 26], 2, 'Half of 46.'),
    optionQ('What is 36 × 25?', 900, [800, 925, 90], 4, '36/4=9, ×100 = 900.'),
    optionQ(
      'What is 84 × 11?',
      924,
      [814, 904, 8404],
      3,
      '8|(8+4)|4 → carry → 924.',
    ),
    optionQ('What is 30% of 90?', 27, [24, 33, 36], 4, '10% of 90 = 9, ×3.'),
  );

  return bank;
}

/**
 * Idempotently seed a mental-math question bank (~100) + two sample sets. Skips if
 * the sets already exist. Runs through the real services so all data is validated.
 */
export async function seedContent(
  app: INestApplicationContext,
): Promise<{ created: boolean; questions: number; papers: number }> {
  const paperRepo = app.get<Repository<Paper>>(getRepositoryToken(Paper));
  const existing = await paperRepo.findOne({
    where: { title: In([SPRINT_TITLE, STANDARD_TITLE]) },
  });
  if (existing) return { created: false, questions: 0, papers: 0 };

  const questions = app.get(QuestionsService);
  const papers = app.get(PapersService);

  const bank = buildBank();
  const ids: string[] = [];
  for (const q of bank) {
    const created = await questions.create(q);
    ids.push(created.id);
  }

  // Two curated, distinct subsets across tricks/levels.
  const sprintIds = [0, 32, 16, 48, 56, 62, 76, 88, 24, 40, 8, 70].map(
    (i) => ids[i],
  );
  const standardIds = [
    4, 12, 20, 28, 36, 44, 52, 60, 64, 68, 72, 80, 84, 90, 1, 17, 33, 49, 57,
    92,
  ].map((i) => ids[i]);

  await papers.create({ title: SPRINT_TITLE, questionIds: sprintIds });
  await papers.create({ title: STANDARD_TITLE, questionIds: standardIds });

  return { created: true, questions: ids.length, papers: 2 };
}
