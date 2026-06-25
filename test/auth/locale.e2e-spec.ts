import request from 'supertest';
import { uniqueDeviceId, uniqueSub } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asSuccess } from '../helpers/envelope';
import { makeGoogleToken } from '../helpers/google-stub';

interface LoginBody {
  accessToken: string;
  user: { id: string; country: string | null; timezone: string | null };
}

/**
 * Country + timezone are auto-detected at sign-in (device hints, with an IP/header
 * fallback for country). GEOIP_ENABLED=false in tests, so these cover the device
 * path and the trusted-header path; bad hints must be dropped, never block login.
 */
describe('Sign-in locale capture (country + timezone)', () => {
  let ctx: TestAppContext;
  const server = () => ctx.app.getHttpServer();

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('stores device-sent country (upper-cased) + timezone on social login', async () => {
    const idToken = makeGoogleToken({ sub: uniqueSub() });
    const res = await request(server())
      .post('/v1/auth/social/google')
      .send({ idToken, country: 'in', timezone: 'Asia/Kolkata' })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBe('IN');
    expect(data.user.timezone).toBe('Asia/Kolkata');

    // Persisted, not just echoed — GET /me reads it back from the DB.
    const me = await request(server())
      .get('/v1/me')
      .set('Authorization', `Bearer ${data.accessToken}`)
      .expect(200);
    const profile = asSuccess<LoginBody['user']>(me.body).data;
    expect(profile.country).toBe('IN');
    expect(profile.timezone).toBe('Asia/Kolkata');
  });

  it('drops invalid hints (still 200, country/timezone null)', async () => {
    const idToken = makeGoogleToken({ sub: uniqueSub() });
    const res = await request(server())
      .post('/v1/auth/social/google')
      .send({ idToken, country: 'INDIA', timezone: 'Not/AZone' })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBeNull();
    expect(data.user.timezone).toBeNull();
  });

  it('falls back to the trusted country header when the device omits it', async () => {
    const res = await request(server())
      .post('/v1/auth/guest')
      .set('cf-ipcountry', 'us')
      .send({ deviceId: uniqueDeviceId(), timezone: 'America/New_York' })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBe('US'); // from cf-ipcountry header
    expect(data.user.timezone).toBe('America/New_York'); // from the device
  });

  it('captures locale on guest login from the request body', async () => {
    const res = await request(server())
      .post('/v1/auth/guest')
      .send({
        deviceId: uniqueDeviceId(),
        country: 'GB',
        timezone: 'Europe/London',
      })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBe('GB');
    expect(data.user.timezone).toBe('Europe/London');
  });

  it('refreshes the values on a subsequent login (sign-in-only freshness)', async () => {
    const sub = uniqueSub();
    await request(server())
      .post('/v1/auth/social/google')
      .send({
        idToken: makeGoogleToken({ sub }),
        country: 'IN',
        timezone: 'Asia/Kolkata',
      })
      .expect(200);

    // Same user signs in again from a new location → values update.
    const second = await request(server())
      .post('/v1/auth/social/google')
      .send({
        idToken: makeGoogleToken({ sub }),
        country: 'US',
        timezone: 'America/Los_Angeles',
      })
      .expect(200);

    const { data } = asSuccess<LoginBody>(second.body);
    expect(data.user.country).toBe('US');
    expect(data.user.timezone).toBe('America/Los_Angeles');
  });
});
