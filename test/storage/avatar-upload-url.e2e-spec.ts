import request from 'supertest';
import { registerSocialUser, type RegisteredUser } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

describe('Avatar upload (/v1/me/avatar/upload-url)', () => {
  let ctx: TestAppContext;
  let user: RegisteredUser;

  beforeAll(async () => {
    ctx = await createTestApp();
    user = await registerSocialUser(ctx.app.getHttpServer());
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('returns a presigned upload URL with a per-user key + public URL', async () => {
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/me/avatar/upload-url')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ contentType: 'image/png' })
      .expect(200);
    const body = asSuccess<{
      uploadUrl: string;
      publicUrl: string;
      key: string;
      expiresInSeconds: number;
    }>(res.body);
    expect(body.data.key).toMatch(
      new RegExp(`^avatars/${user.userId}/[a-f0-9-]+\\.png$`),
    );
    expect(body.data.publicUrl).toBe(`https://test-cdn.local/${body.data.key}`);
    expect(body.data.expiresInSeconds).toBeGreaterThan(0);
  });

  it('rejects an unsupported content type (400 VALIDATION_ERROR)', async () => {
    const res = await request(ctx.app.getHttpServer())
      .post('/v1/me/avatar/upload-url')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ contentType: 'image/gif' })
      .expect(400);
    expect(asError(res.body).error.code).toBe('VALIDATION_ERROR');
  });

  it('requires auth', async () => {
    await request(ctx.app.getHttpServer())
      .post('/v1/me/avatar/upload-url')
      .send({ contentType: 'image/png' })
      .expect(401);
  });

  it('persists a valid (own-bucket) avatarUrl via PATCH /me/profile', async () => {
    const u = await registerSocialUser(ctx.app.getHttpServer());
    const upload = await request(ctx.app.getHttpServer())
      .post('/v1/me/avatar/upload-url')
      .set('Authorization', `Bearer ${u.accessToken}`)
      .send({ contentType: 'image/png' })
      .expect(200);
    const publicUrl = asSuccess<{ publicUrl: string }>(upload.body).data
      .publicUrl;

    const patched = await request(ctx.app.getHttpServer())
      .patch('/v1/me/profile')
      .set('Authorization', `Bearer ${u.accessToken}`)
      .send({ avatarUrl: publicUrl })
      .expect(200);
    expect(asSuccess<{ avatarUrl: string }>(patched.body).data.avatarUrl).toBe(
      publicUrl,
    );
  });

  it('rejects a foreign-origin avatarUrl with 422 AVATAR_URL_INVALID', async () => {
    const u = await registerSocialUser(ctx.app.getHttpServer());
    const res = await request(ctx.app.getHttpServer())
      .patch('/v1/me/profile')
      .set('Authorization', `Bearer ${u.accessToken}`)
      .send({ avatarUrl: 'https://evil.example.com/avatars/x.png' })
      .expect(422);
    expect(asError(res.body).error.code).toBe('AVATAR_URL_INVALID');
  });
});
