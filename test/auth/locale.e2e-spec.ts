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
 * Country + timezone are captured at sign-in from the DEVICE only
 * (expo-localization) — no IP/GeoIP/header guessing. Bad hints are dropped (never
 * block login), and IP/country headers must not influence the stored country.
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

  it('derives country from the device timezone on social login', async () => {
    const idToken = makeGoogleToken({ sub: uniqueSub() });
    const res = await request(server())
      .post('/v1/auth/social/google')
      .send({ idToken, timezone: 'Asia/Kolkata' }) // no country sent
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBe('IN'); // derived from the timezone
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

  it('maps the legacy Asia/Calcutta alias → IN (real-world device case)', async () => {
    const res = await request(server())
      .post('/v1/auth/guest')
      .send({ deviceId: uniqueDeviceId(), timezone: 'Asia/Calcutta' })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBe('IN');
    expect(data.user.timezone).toBe('Asia/Calcutta');
  });

  it('timezone wins over the device locale region (regionCode)', async () => {
    // An en-GB device in India sends country "GB" but timezone Asia/Kolkata.
    const idToken = makeGoogleToken({ sub: uniqueSub() });
    const res = await request(server())
      .post('/v1/auth/social/google')
      .send({ idToken, country: 'GB', timezone: 'Asia/Kolkata' })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBe('IN'); // NOT GB — from the timezone
  });

  it('ignores IP/country headers — country comes from the timezone', async () => {
    const res = await request(server())
      .post('/v1/auth/guest')
      .set('cf-ipcountry', 'us') // a CDN-style header must NOT influence country
      .send({ deviceId: uniqueDeviceId(), timezone: 'Asia/Kolkata' })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBe('IN'); // from timezone, header ignored
    expect(data.user.timezone).toBe('Asia/Kolkata');
  });

  it('drops an invalid/unmappable timezone (country & timezone null)', async () => {
    const idToken = makeGoogleToken({ sub: uniqueSub() });
    const res = await request(server())
      .post('/v1/auth/social/google')
      .send({ idToken, country: 'INDIA', timezone: 'Not/AZone' })
      .expect(200);

    const { data } = asSuccess<LoginBody>(res.body);
    expect(data.user.country).toBeNull();
    expect(data.user.timezone).toBeNull();
  });

  it('refreshes the values on a subsequent login (sign-in-only freshness)', async () => {
    const sub = uniqueSub();
    await request(server())
      .post('/v1/auth/social/google')
      .send({ idToken: makeGoogleToken({ sub }), timezone: 'Asia/Kolkata' })
      .expect(200);

    // Same user signs in again from a new location → values update.
    const second = await request(server())
      .post('/v1/auth/social/google')
      .send({
        idToken: makeGoogleToken({ sub }),
        timezone: 'America/Los_Angeles',
      })
      .expect(200);

    const { data } = asSuccess<LoginBody>(second.body);
    expect(data.user.country).toBe('US');
    expect(data.user.timezone).toBe('America/Los_Angeles');
  });
});
