import request from 'supertest';
import { createStaff, loginStaff } from '../helpers/admin';
import { registerSocialUser } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

interface PublicConfig {
  minIosVersion: string;
  minAndroidVersion: string;
  iosStoreUrl: string | null;
  androidStoreUrl: string | null;
}

describe('App config (force-update gate)', () => {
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

  it('serves a default config on the public endpoint without auth', async () => {
    const res = await request(server()).get('/v1/app-config').expect(200);
    const cfg = asSuccess<PublicConfig>(res.body).data;
    expect(cfg.minIosVersion).toEqual(expect.any(String));
    expect(cfg.minAndroidVersion).toEqual(expect.any(String));
    // The default row carries no store URLs yet.
    expect(cfg.iosStoreUrl).toBeNull();
  });

  it('admin PATCH updates the minimums and it shows on the public read', async () => {
    await request(server())
      .patch('/v1/admin/app-config')
      .set('Authorization', `Bearer ${token}`)
      .send({
        minIosVersion: '2.4.0',
        minAndroidVersion: '2.3.1',
        androidStoreUrl:
          'https://play.google.com/store/apps/details?id=com.mathbooster.app',
      })
      .expect(200);

    const res = await request(server()).get('/v1/app-config').expect(200);
    const cfg = asSuccess<PublicConfig>(res.body).data;
    expect(cfg.minIosVersion).toBe('2.4.0');
    expect(cfg.minAndroidVersion).toBe('2.3.1');
    expect(cfg.androidStoreUrl).toContain('com.mathbooster.app');
  });

  it('rejects a non-semver version (400 VALIDATION_ERROR)', async () => {
    const res = await request(server())
      .patch('/v1/admin/app-config')
      .set('Authorization', `Bearer ${token}`)
      .send({ minIosVersion: 'v2' })
      .expect(400);
    expect(asError(res.body).error.code).toBe('VALIDATION_ERROR');
  });

  it('requires a staff token to read the admin config (401)', async () => {
    await request(server()).get('/v1/admin/app-config').expect(401);
  });

  it('rejects an end-user token on the admin editor (401)', async () => {
    const user = await registerSocialUser(server());
    await request(server())
      .patch('/v1/admin/app-config')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ minIosVersion: '3.0.0' })
      .expect(401);
  });
});
