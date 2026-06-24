import request from 'supertest';
import { registerSocialUser } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asSuccess } from '../helpers/envelope';

describe('GET /v1/users/check-username', () => {
  let ctx: TestAppContext;
  let token: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    token = (await registerSocialUser(ctx.app.getHttpServer())).accessToken;
  });

  afterAll(async () => {
    await ctx.close();
  });

  const check = (username: string) =>
    request(ctx.app.getHttpServer())
      .get('/v1/users/check-username')
      .query({ username })
      .set('Authorization', `Bearer ${token}`);

  it('requires auth', async () => {
    await request(ctx.app.getHttpServer())
      .get('/v1/users/check-username')
      .query({ username: 'whoever' })
      .expect(401);
  });

  it('returns available:true for a fresh handle', async () => {
    const res = await check('freshhandle1').expect(200);
    expect(asSuccess<{ available: boolean }>(res.body).data.available).toBe(
      true,
    );
  });

  it('returns reason:invalid for a too-short / bad-char handle', async () => {
    expect(
      asSuccess<{ reason?: string }>((await check('ab').expect(200)).body).data
        .reason,
    ).toBe('invalid');
    expect(
      asSuccess<{ reason?: string }>(
        (await check('Bad Name!').expect(200)).body,
      ).data.reason,
    ).toBe('invalid');
  });

  it('returns reason:reserved for a reserved handle', async () => {
    const res = await check('admin').expect(200);
    expect(asSuccess<{ reason?: string }>(res.body).data.reason).toBe(
      'reserved',
    );
  });

  it('returns reason:taken after a handle is claimed (case-insensitive)', async () => {
    const claimer = await registerSocialUser(ctx.app.getHttpServer());
    await request(ctx.app.getHttpServer())
      .patch('/v1/me/profile')
      .set('Authorization', `Bearer ${claimer.accessToken}`)
      .send({ username: 'claimedhandle' })
      .expect(200);

    // Same handle, different case → citext means it's taken.
    const res = await check('ClaimedHandle').expect(200);
    const body = asSuccess<{ available: boolean; reason?: string }>(res.body);
    expect(body.data.available).toBe(false);
    expect(body.data.reason).toBe('taken');
  });
});
