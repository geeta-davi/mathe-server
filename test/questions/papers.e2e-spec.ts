import request from 'supertest';
import { createStaff, loginStaff } from '../helpers/admin';
import { registerSocialUser } from '../helpers/auth';
import { createQuestion } from '../helpers/content';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

interface PaperDetail {
  id: string;
  title: string;
  questionCount: number;
  questionIds: string[];
  questions: { id: string }[];
}

describe('Admin papers CRUD (/v1/admin/papers)', () => {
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

  const auth = (req: request.Test) =>
    req.set('Authorization', `Bearer ${token}`);

  async function twoQuestionIds(): Promise<[string, string]> {
    const a = await createQuestion(server(), token, { answer: '1' });
    const b = await createQuestion(server(), token, { answer: '2' });
    return [a.id, b.id];
  }

  it('creates a paper and returns its questions in order', async () => {
    const [q1, q2] = await twoQuestionIds();
    const created = await auth(request(server()).post('/v1/admin/papers'))
      .send({ title: 'Mixed Drill', questionIds: [q1, q2] })
      .expect(201);
    const id = asSuccess<{ id: string; questionCount: number }>(created.body)
      .data.id;
    expect(
      asSuccess<{ questionCount: number }>(created.body).data.questionCount,
    ).toBe(2);

    const res = await auth(
      request(server()).get(`/v1/admin/papers/${id}`),
    ).expect(200);
    const detail = asSuccess<PaperDetail>(res.body).data;
    expect(detail.questionIds).toEqual([q1, q2]);
    expect(detail.questions.map((q) => q.id)).toEqual([q1, q2]); // expanded, ordered
  });

  it('reorders questions on update', async () => {
    const [q1, q2] = await twoQuestionIds();
    const created = await auth(request(server()).post('/v1/admin/papers'))
      .send({ title: 'Reorder me', questionIds: [q1, q2] })
      .expect(201);
    const id = asSuccess<{ id: string }>(created.body).data.id;

    await auth(request(server()).patch(`/v1/admin/papers/${id}`))
      .send({ questionIds: [q2, q1] })
      .expect(200);

    const res = await auth(
      request(server()).get(`/v1/admin/papers/${id}`),
    ).expect(200);
    expect(
      asSuccess<PaperDetail>(res.body).data.questions.map((q) => q.id),
    ).toEqual([q2, q1]);
  });

  it('allows an empty (draft) paper', async () => {
    const res = await auth(request(server()).post('/v1/admin/papers'))
      .send({ title: 'Empty draft', questionIds: [] })
      .expect(201);
    expect(
      asSuccess<{ questionCount: number }>(res.body).data.questionCount,
    ).toBe(0);
  });

  it('rejects unknown question ids (422)', async () => {
    const res = await auth(request(server()).post('/v1/admin/papers'))
      .send({
        title: 'Bad refs',
        questionIds: ['00000000-0000-4000-8000-000000000000'],
      })
      .expect(422);
    expect(asError(res.body).error.code).toBe('UNKNOWN_QUESTION_IDS');
  });

  it('lists papers (search by title)', async () => {
    const [q1] = await twoQuestionIds();
    await auth(request(server()).post('/v1/admin/papers'))
      .send({ title: 'zzpapertoken Quiz', questionIds: [q1] })
      .expect(201);
    const res = await auth(
      request(server()).get('/v1/admin/papers?search=zzpapertoken'),
    ).expect(200);
    const { data } = asSuccess<{
      items: { title: string }[];
      meta: { total: number };
    }>(res.body);
    expect(data.meta.total).toBe(1);
    expect(data.items[0].title).toContain('zzpapertoken');
  });

  it('deletes a paper (then 404)', async () => {
    const created = await auth(request(server()).post('/v1/admin/papers'))
      .send({ title: 'Delete me', questionIds: [] })
      .expect(201);
    const id = asSuccess<{ id: string }>(created.body).data.id;
    await auth(request(server()).delete(`/v1/admin/papers/${id}`)).expect(204);
    await auth(request(server()).get(`/v1/admin/papers/${id}`)).expect(404);
  });

  it('rejects without a staff token, and rejects an end-user token (401)', async () => {
    await request(server()).get('/v1/admin/papers').expect(401);
    const user = await registerSocialUser(server());
    await request(server())
      .get('/v1/admin/papers')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(401);
  });
});
