import request from 'supertest';
import { registerSocialUser } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

describe('Profile / onboarding (/v1/me)', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  const patch = (token: string, body: Record<string, unknown>) =>
    request(ctx.app.getHttpServer())
      .patch('/v1/me/profile')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  it('GET /me shows needsOnboarding until a username is claimed', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer(), {
      name: 'Ada',
    });
    const res = await request(ctx.app.getHttpServer())
      .get('/v1/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(200);
    const body = asSuccess<{
      displayName: string;
      needsOnboarding: boolean;
      profileComplete: boolean;
      isPaid: boolean;
      status?: unknown;
      deletedAt?: unknown;
    }>(res.body);
    expect(body.data.displayName).toBe('Ada');
    expect(body.data.needsOnboarding).toBe(true);
    expect(body.data.profileComplete).toBe(false);
    // ad-free flag exposed to the client, false by default
    expect(body.data.isPaid).toBe(false);
    // presenter must not leak internal fields
    expect(body.data.status).toBeUndefined();
    expect(body.data.deletedAt).toBeUndefined();
  });

  it('claims a username → completes onboarding', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    const res = await patch(user.accessToken, {
      username: 'ada_lovelace',
    }).expect(200);
    const body = asSuccess<{
      username: string;
      needsOnboarding: boolean;
      profileComplete: boolean;
    }>(res.body);
    expect(body.data.username).toBe('ada_lovelace');
    expect(body.data.needsOnboarding).toBe(false);
    expect(body.data.profileComplete).toBe(true);
  });

  it('rejects a duplicate username with 409 USERNAME_TAKEN', async () => {
    const a = await registerSocialUser(ctx.app.getHttpServer());
    const b = await registerSocialUser(ctx.app.getHttpServer());
    await patch(a.accessToken, { username: 'duphandle' }).expect(200);
    const res = await patch(b.accessToken, { username: 'duphandle' }).expect(
      409,
    );
    expect(asError(res.body).error.code).toBe('USERNAME_TAKEN');
  });

  it('rejects a reserved username with 422 USERNAME_RESERVED', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    const res = await patch(user.accessToken, { username: 'support' }).expect(
      422,
    );
    expect(asError(res.body).error.code).toBe('USERNAME_RESERVED');
  });

  it('rejects a bad-format username with 400 VALIDATION_ERROR', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    const res = await patch(user.accessToken, { username: 'ab' }).expect(400);
    expect(asError(res.body).error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects changing an already-set username with 409 USERNAME_ALREADY_SET', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    await patch(user.accessToken, { username: 'firsthandle' }).expect(200);
    const res = await patch(user.accessToken, {
      username: 'secondhandle',
    }).expect(409);
    expect(asError(res.body).error.code).toBe('USERNAME_ALREADY_SET');
  });

  it('skip finishes onboarding while leaving username null', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/me/onboarding/skip')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(200);
    const body = asSuccess<{
      username: string | null;
      needsOnboarding: boolean;
    }>(res.body);
    expect(body.data.username).toBeNull();
    expect(body.data.needsOnboarding).toBe(false);
  });
});
