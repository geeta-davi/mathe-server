import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { Repository } from 'typeorm';
import { User, UserStatus } from '../../src/users/entities/user.entity';
import { uniqueEmail, uniqueSub } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';
import { makeGoogleToken } from '../helpers/google-stub';

describe('POST /v1/auth/social/google', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('creates a user on first login, seeds displayName, returns tokens', async () => {
    const idToken = makeGoogleToken({
      sub: uniqueSub(),
      email: uniqueEmail('new'),
      name: 'Rohit Sharma',
    });
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/auth/social/google')
      .send({ idToken })
      .expect(200);

    const body = asSuccess<{
      accessToken: string;
      refreshToken: string;
      user: { id: string; displayName: string; needsOnboarding: boolean };
    }>(res.body);
    expect(body.data.accessToken).toEqual(expect.any(String));
    expect(body.data.refreshToken).toEqual(expect.any(String));
    expect(body.data.user.displayName).toBe('Rohit Sharma');
    expect(body.data.user.needsOnboarding).toBe(true);
  });

  it('returns the SAME user when the same Google sub logs in again', async () => {
    const token = makeGoogleToken({
      sub: uniqueSub(),
      email: uniqueEmail('rpt'),
    });
    const first = await request(ctx.app.getHttpServer())
      .post('/v1/auth/social/google')
      .send({ idToken: token })
      .expect(200);
    const second = await request(ctx.app.getHttpServer())
      .post('/v1/auth/social/google')
      .send({ idToken: token })
      .expect(200);
    expect(asSuccess<{ user: { id: string } }>(second.body).data.user.id).toBe(
      asSuccess<{ user: { id: string } }>(first.body).data.user.id,
    );
  });

  it('works via the /v1/auth/google alias', async () => {
    const idToken = makeGoogleToken({ sub: uniqueSub() });
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/auth/google')
      .send({ idToken })
      .expect(200);
    expect(
      asSuccess<{ accessToken: string }>(res.body).data.accessToken,
    ).toEqual(expect.any(String));
  });

  it('rejects a malformed token with 401 SOCIAL_TOKEN_INVALID', async () => {
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/auth/social/google')
      .send({ idToken: 'not-a-token' })
      .expect(401);
    expect(asError(res.body).error.code).toBe('SOCIAL_TOKEN_INVALID');
  });

  it('rejects an unsupported provider with 400 SOCIAL_PROVIDER_UNSUPPORTED', async () => {
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/auth/social/myspace')
      .send({ idToken: makeGoogleToken({ sub: uniqueSub() }) })
      .expect(400);
    expect(asError(res.body).error.code).toBe('SOCIAL_PROVIDER_UNSUPPORTED');
  });

  it('rejects a suspended user with 403 ACCOUNT_SUSPENDED', async () => {
    const token = makeGoogleToken({
      sub: uniqueSub(),
      email: uniqueEmail('sus'),
    });
    const first = await request(ctx.app.getHttpServer())
      .post('/v1/auth/social/google')
      .send({ idToken: token })
      .expect(200);
    const userId = asSuccess<{ user: { id: string } }>(first.body).data.user.id;

    const users = ctx.app.get<Repository<User>>(getRepositoryToken(User));
    await users.update({ id: userId }, { status: UserStatus.SUSPENDED });

    const res = await request(ctx.app.getHttpServer())
      .post('/v1/auth/social/google')
      .send({ idToken: token })
      .expect(403);
    expect(asError(res.body).error.code).toBe('ACCOUNT_SUSPENDED');
  });
});
