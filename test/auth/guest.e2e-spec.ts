import request from 'supertest';
import {
  registerGuest,
  registerSocialUser,
  uniqueDeviceId,
  uniqueEmail,
  uniqueSub,
} from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asError, asSuccess } from '../helpers/envelope';
import { makeGoogleToken } from '../helpers/google-stub';

interface GuestUser {
  id: string;
  isGuest: boolean;
  username: string | null;
  email: string | null;
  needsOnboarding: boolean;
}
type SessionBody = {
  accessToken: string;
  refreshToken: string;
  user: GuestUser;
  outcome?: 'linked' | 'switched_existing';
};

describe('Guest login + upgrade-to-Google', () => {
  let ctx: TestAppContext;
  const server = () => ctx.app.getHttpServer();

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('creates a guest that lands straight in the app (isGuest, no onboarding)', async () => {
    const res = await request(server())
      .post('/v1/auth/guest')
      .send({ deviceId: uniqueDeviceId() })
      .expect(200);

    const { data } = asSuccess<SessionBody>(res.body);
    expect(data.accessToken).toEqual(expect.any(String));
    expect(data.user.isGuest).toBe(true);
    expect(data.user.needsOnboarding).toBe(false);

    // The guest session authenticates protected routes.
    const me = await request(server())
      .get('/v1/auth/me')
      .set('Authorization', `Bearer ${data.accessToken}`)
      .expect(200);
    expect(asSuccess<GuestUser>(me.body).data.isGuest).toBe(true);
  });

  it('returns the SAME guest for the same device id, a different one otherwise', async () => {
    const deviceId = uniqueDeviceId();
    const a = await registerGuest(server(), deviceId);
    const b = await registerGuest(server(), deviceId);
    const c = await registerGuest(server(), uniqueDeviceId());
    expect(b.userId).toBe(a.userId);
    expect(c.userId).not.toBe(a.userId);
  });

  it('upgrades a NEW Google account onto the guest in place, preserving data', async () => {
    const guest = await registerGuest(server());

    // Guest claims a username while exploring.
    const username = `g${Math.random().toString(36).slice(2, 9)}`;
    await request(server())
      .patch('/v1/me/profile')
      .set('Authorization', `Bearer ${guest.accessToken}`)
      .send({ username })
      .expect(200);

    const email = uniqueEmail('upgrade');
    const res = await request(server())
      .post('/v1/auth/guest/upgrade')
      .set('Authorization', `Bearer ${guest.accessToken}`)
      .send({
        provider: 'google',
        idToken: makeGoogleToken({ sub: uniqueSub(), email }),
      })
      .expect(200);

    const { data } = asSuccess<SessionBody>(res.body);
    expect(data.outcome).toBe('linked');
    expect(data.user.id).toBe(guest.userId); // same account
    expect(data.user.isGuest).toBe(false);
    expect(data.user.username).toBe(username); // data preserved
    expect(data.user.email).toBe(email);
  });

  it('switches to the EXISTING account when that Google is already registered', async () => {
    const sub = uniqueSub();
    const existing = await registerSocialUser(server(), {
      sub,
      email: uniqueEmail('existing'),
    });
    const guest = await registerGuest(server());

    const res = await request(server())
      .post('/v1/auth/guest/upgrade')
      .set('Authorization', `Bearer ${guest.accessToken}`)
      .send({ provider: 'google', idToken: makeGoogleToken({ sub }) })
      .expect(200);

    const { data } = asSuccess<SessionBody>(res.body);
    expect(data.outcome).toBe('switched_existing');
    expect(data.user.id).toBe(existing.userId);
    expect(data.user.id).not.toBe(guest.userId);

    // The guest's old session is revoked; the returned session works.
    await request(server())
      .get('/v1/auth/me')
      .set('Authorization', `Bearer ${guest.accessToken}`)
      .expect(401);
    const me = await request(server())
      .get('/v1/auth/me')
      .set('Authorization', `Bearer ${data.accessToken}`)
      .expect(200);
    expect(asSuccess<GuestUser>(me.body).data.id).toBe(existing.userId);
  });

  it('rejects upgrade when the caller is already a full account (409 NOT_A_GUEST)', async () => {
    const social = await registerSocialUser(server());
    const res = await request(server())
      .post('/v1/auth/guest/upgrade')
      .set('Authorization', `Bearer ${social.accessToken}`)
      .send({
        provider: 'google',
        idToken: makeGoogleToken({ sub: uniqueSub() }),
      })
      .expect(409);
    expect(asError(res.body).error.code).toBe('NOT_A_GUEST');
  });

  it('requires authentication to upgrade (401)', async () => {
    await request(server())
      .post('/v1/auth/guest/upgrade')
      .send({
        provider: 'google',
        idToken: makeGoogleToken({ sub: uniqueSub() }),
      })
      .expect(401);
  });
});
