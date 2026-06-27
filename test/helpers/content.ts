import request from 'supertest';
import type { App } from 'supertest/types';
import { asSuccess } from './envelope';

export interface CreatedQuestion {
  id: string;
  prompt: string;
  type: string;
  level: number;
  options: string[] | null;
  answer: string;
}

/** Create a question via the admin API (defaults to a simple input question). */
export async function createQuestion(
  server: App,
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<CreatedQuestion> {
  const res = await request(server)
    .post('/v1/admin/questions')
    .set('Authorization', `Bearer ${token}`)
    .send({
      prompt: 'What is 2 + 2?',
      type: 'input',
      level: 1,
      answer: '4',
      ...overrides,
    })
    .expect(201);
  return asSuccess<CreatedQuestion>(res.body).data;
}
