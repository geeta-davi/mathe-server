import request from 'supertest';
import { createStaff, loginStaff } from '../helpers/admin';
import { registerSocialUser } from '../helpers/auth';
import { createQuestion } from '../helpers/content';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

interface QuestionView {
  id: string;
  prompt: string;
  type: string;
  level: number;
  options: string[] | null;
  answer: string;
}
interface Page {
  items: QuestionView[];
  meta: { total: number; pageSize: number; hasNext: boolean };
}

describe('Admin questions CRUD (/v1/admin/questions)', () => {
  let ctx: TestAppContext;
  let token: string;
  const server = () => ctx.app.getHttpServer();

  beforeAll(async () => {
    ctx = await createTestApp();
    const staff = await createStaff(ctx.app);
    token = (await loginStaff(ctx.app, staff.email, staff.password))
      .accessToken;
  });
  afterAll(async () => {
    await ctx.close();
  });

  const post = (body: Record<string, unknown>) =>
    request(server())
      .post('/v1/admin/questions')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  it('creates an input question and reads it back', async () => {
    const created = await createQuestion(server(), token, {
      prompt: 'unique-marker-input What is 9 - 4?',
      answer: '5',
    });
    expect(created.id).toEqual(expect.any(String));
    expect(created.options).toBeNull();

    const res = await request(server())
      .get(`/v1/admin/questions/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(asSuccess<QuestionView>(res.body).data.answer).toBe('5');
  });

  it('creates a valid option question (answer ∈ options)', async () => {
    const res = await post({
      prompt: 'Pick the even number',
      type: 'option',
      level: 2,
      options: ['3', '4', '5'],
      answer: '4',
    }).expect(201);
    const q = asSuccess<QuestionView>(res.body).data;
    expect(q.options).toEqual(['3', '4', '5']);
    expect(q.answer).toBe('4');
  });

  it('rejects an option question whose answer is not an option (422)', async () => {
    const res = await post({
      prompt: 'Bad option q',
      type: 'option',
      level: 2,
      options: ['1', '2'],
      answer: '9',
    }).expect(422);
    expect(asError(res.body).error.code).toBe('ANSWER_NOT_IN_OPTIONS');
  });

  it('rejects an option question with fewer than 2 options (422)', async () => {
    const res = await post({
      prompt: 'Too few options',
      type: 'option',
      level: 1,
      options: ['only-one'],
      answer: 'only-one',
    }).expect(422);
    expect(asError(res.body).error.code).toBe('OPTIONS_REQUIRED');
  });

  it('normalizes a true_false answer and clears options', async () => {
    const res = await post({
      prompt: 'The sky is blue',
      type: 'true_false',
      level: 0,
      options: ['ignored'],
      answer: 'True',
    }).expect(201);
    const q = asSuccess<QuestionView>(res.body).data;
    expect(q.answer).toBe('true'); // lower-cased
    expect(q.options).toBeNull(); // options dropped for true_false
  });

  it('rejects a true_false answer that is not true/false (422)', async () => {
    const res = await post({
      prompt: 'Bad boolean',
      type: 'true_false',
      level: 0,
      answer: 'maybe',
    }).expect(422);
    expect(asError(res.body).error.code).toBe('INVALID_BOOLEAN_ANSWER');
  });

  it('lists with search + type filter + pagination', async () => {
    await createQuestion(server(), token, {
      prompt: 'zzsearchtoken alpha',
      type: 'input',
      answer: '1',
    });
    await createQuestion(server(), token, {
      prompt: 'zzsearchtoken beta',
      type: 'input',
      answer: '2',
    });

    const res = await request(server())
      .get(
        '/v1/admin/questions?search=zzsearchtoken&type=input&page=1&pageSize=1',
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const { data } = asSuccess<Page>(res.body);
    expect(data.items).toHaveLength(1);
    expect(data.meta.total).toBe(2);
    expect(data.meta.hasNext).toBe(true);
  });

  it('updates a question', async () => {
    const created = await createQuestion(server(), token, { answer: '4' });
    const res = await request(server())
      .patch(`/v1/admin/questions/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ level: 7, prompt: 'updated prompt' })
      .expect(200);
    const q = asSuccess<QuestionView>(res.body).data;
    expect(q.level).toBe(7);
    expect(q.prompt).toBe('updated prompt');
  });

  it('deletes a question (then 404)', async () => {
    const created = await createQuestion(server(), token);
    await request(server())
      .delete(`/v1/admin/questions/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    await request(server())
      .get(`/v1/admin/questions/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(server())
      .get('/v1/admin/questions/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    expect(asError(res.body).error.code).toBe('QUESTION_NOT_FOUND');
  });

  it('rejects a request without a staff token (401)', async () => {
    await request(server()).get('/v1/admin/questions').expect(401);
  });

  it('rejects an end-user token (cross-actor separation, 401)', async () => {
    const user = await registerSocialUser(server());
    await request(server())
      .get('/v1/admin/questions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(401);
  });
});
