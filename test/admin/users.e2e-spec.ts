import request from 'supertest';
import {
  registerGuest,
  registerSocialUser,
  uniqueEmail,
} from '../helpers/auth';
import { createStaff, loginStaff } from '../helpers/admin';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';

interface AdminUser {
  id: string;
  email: string | null;
  isPaid: boolean;
  isGuest: boolean;
  status: string;
}
interface UserPage {
  items: AdminUser[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

describe('Admin users list (GET /v1/admin/users)', () => {
  let ctx: TestAppContext;
  const server = () => ctx.app.getHttpServer();

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.close();
  });

  const staffToken = async (): Promise<string> => {
    const staff = await createStaff(ctx.app);
    const session = await loginStaff(ctx.app, staff.email, staff.password);
    return session.accessToken;
  };

  it('lists users (newest first) with isPaid:false by default', async () => {
    await registerSocialUser(server());
    await registerGuest(server());
    const token = await staffToken();

    const res = await request(server())
      .get('/v1/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const { data } = asSuccess<UserPage>(res.body);
    expect(Array.isArray(data.items)).toBe(true);
    expect(data.items.length).toBeGreaterThanOrEqual(2);
    expect(data.meta.total).toBeGreaterThanOrEqual(2);
    expect(data.items.every((u) => u.isPaid === false)).toBe(true);
    // presenter must not leak secrets
    expect(data.items[0]).not.toHaveProperty('passwordHash');
  });

  it('paginates (pageSize=1 → one item, hasNext true)', async () => {
    await registerSocialUser(server());
    await registerSocialUser(server());
    const token = await staffToken();

    const res = await request(server())
      .get('/v1/admin/users?page=1&pageSize=1')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const { data } = asSuccess<UserPage>(res.body);
    expect(data.items).toHaveLength(1);
    expect(data.meta.pageSize).toBe(1);
    expect(data.meta.hasNext).toBe(true);
    expect(data.meta.hasPrev).toBe(false);
  });

  it('filters by search (email)', async () => {
    const email = uniqueEmail('findme');
    await registerSocialUser(server(), { email });
    const token = await staffToken();

    const res = await request(server())
      .get(`/v1/admin/users?search=${encodeURIComponent(email)}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const { data } = asSuccess<UserPage>(res.body);
    expect(data.items).toHaveLength(1);
    expect(data.items[0].email).toBe(email);
  });

  it('rejects a request without a staff token (401)', async () => {
    await request(server()).get('/v1/admin/users').expect(401);
  });

  it('rejects an end-user token (cross-actor separation, 401)', async () => {
    const user = await registerSocialUser(server());
    await request(server())
      .get('/v1/admin/users')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(401);
  });

  it('rejects a bad pageSize with 400 VALIDATION_ERROR', async () => {
    const token = await staffToken();
    const res = await request(server())
      .get('/v1/admin/users?pageSize=9999')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
    expect(asError(res.body).error.code).toBe('VALIDATION_ERROR');
  });
});
