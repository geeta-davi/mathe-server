import request from 'supertest';
import { registerSocialUser } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

describe('Auth session (me / refresh / logout)', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('GET /v1/auth/me returns the authenticated profile', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer(), {
      name: 'Grace Hopper',
    });
    const res = await request(ctx.app.getHttpServer())
      .get('/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(200);
    const body = asSuccess<{ id: string; displayName: string }>(res.body);
    expect(body.data.id).toBe(user.userId);
    expect(body.data.displayName).toBe('Grace Hopper');
  });

  it('rejects /me without a token (401)', async () => {
    await request(ctx.app.getHttpServer()).get('/v1/auth/me').expect(401);
  });

  it('rotates the refresh token', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(200);
    const rotated = asSuccess<{ refreshToken: string }>(res.body).data
      .refreshToken;
    expect(rotated).not.toBe(user.refreshToken);
  });

  it('detects refresh-token reuse and revokes the whole session', async () => {
    const server = ctx.app.getHttpServer();
    const user = await registerSocialUser(server);

    const first = await request(server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(200);
    const token2 = asSuccess<{ refreshToken: string }>(first.body).data
      .refreshToken;

    // Replaying the consumed token1 → theft detection (revokes the session).
    const reuse = await request(server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(401);
    expect(asError(reuse.body).error.code).toBe('SESSION_INVALID');

    // token2 is dead too.
    await request(server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: token2 })
      .expect(401);
  });

  it('logout revokes the session immediately (instant logout)', async () => {
    const server = ctx.app.getHttpServer();
    const user = await registerSocialUser(server);

    await request(server)
      .get('/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(200);

    await request(server)
      .post('/v1/auth/logout')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(204);

    await request(server)
      .get('/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(401);
    await request(server)
      .post('/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(401);
  });
});
