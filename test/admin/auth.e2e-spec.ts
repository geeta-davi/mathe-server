import request from 'supertest';
import { StaffStatus } from '../../src/admin/entities/platform-staff.entity';
import { createStaff, loginStaff, uniqueStaffEmail } from '../helpers/admin';
import { registerSocialUser } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

interface StaffLoginBody {
  accessToken: string;
  refreshToken: string;
  staff: {
    id: string;
    email: string;
    status: StaffStatus;
  };
}

describe('Admin auth (login / me / refresh / logout)', () => {
  let ctx: TestAppContext;
  const server = () => ctx.app.getHttpServer();

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('logs a staff member in and returns tokens + a safe profile', async () => {
    const staff = await createStaff(ctx.app);
    const res = await request(server())
      .post('/v1/admin/auth/login')
      .send({ email: staff.email, password: staff.password })
      .expect(200);

    const { data } = asSuccess<StaffLoginBody>(res.body);
    expect(data.accessToken).toEqual(expect.any(String));
    expect(data.refreshToken).toEqual(expect.any(String));
    expect(data.staff.email).toBe(staff.email);
    expect(data.staff).not.toHaveProperty('platformRole');
    expect(data.staff).not.toHaveProperty('passwordHash');
  });

  it('rejects a wrong password (401 INVALID_CREDENTIALS)', async () => {
    const staff = await createStaff(ctx.app);
    const res = await request(server())
      .post('/v1/admin/auth/login')
      .send({ email: staff.email, password: 'wrong-password' })
      .expect(401);
    expect(asError(res.body).error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects an unknown email (401 INVALID_CREDENTIALS)', async () => {
    const res = await request(server())
      .post('/v1/admin/auth/login')
      .send({ email: uniqueStaffEmail(), password: 'password123' })
      .expect(401);
    expect(asError(res.body).error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects a suspended account (403 ACCOUNT_SUSPENDED)', async () => {
    const staff = await createStaff(ctx.app, {
      status: StaffStatus.SUSPENDED,
    });
    const res = await request(server())
      .post('/v1/admin/auth/login')
      .send({ email: staff.email, password: staff.password })
      .expect(403);
    expect(asError(res.body).error.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('GET /me returns the authenticated staff profile', async () => {
    const staff = await createStaff(ctx.app);
    const session = await loginStaff(ctx.app, staff.email, staff.password);
    const res = await request(server())
      .get('/v1/admin/auth/me')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .expect(200);
    expect(asSuccess<{ id: string }>(res.body).data.id).toBe(staff.id);
  });

  it('rejects /me without a token (401)', async () => {
    await request(server()).get('/v1/admin/auth/me').expect(401);
  });

  it('rotates the refresh token', async () => {
    const staff = await createStaff(ctx.app);
    const session = await loginStaff(ctx.app, staff.email, staff.password);
    const res = await request(server())
      .post('/v1/admin/auth/refresh')
      .send({ refreshToken: session.refreshToken })
      .expect(200);
    const rotated = asSuccess<{ refreshToken: string }>(res.body).data
      .refreshToken;
    expect(rotated).not.toBe(session.refreshToken);
  });

  it('logout revokes the session immediately (instant logout)', async () => {
    const staff = await createStaff(ctx.app);
    const session = await loginStaff(ctx.app, staff.email, staff.password);

    await request(server())
      .get('/v1/admin/auth/me')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .expect(200);
    await request(server())
      .post('/v1/admin/auth/logout')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .expect(204);
    await request(server())
      .get('/v1/admin/auth/me')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .expect(401);
  });

  it('does not accept an end-user token on admin routes (separate JWT)', async () => {
    const user = await registerSocialUser(server());
    await request(server())
      .get('/v1/admin/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(401);
  });
});
