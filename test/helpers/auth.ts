import request from 'supertest';
import type { App } from 'supertest/types';
import { asSuccess } from './envelope';
import { makeGoogleToken } from './google-stub';

export const uniqueEmail = (prefix: string): string =>
  `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com`;

/** A unique Google `sub` (the provider's stable subject id). */
export const uniqueSub = (prefix = 'g'): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** A unique client device id (for guest login). */
export const uniqueDeviceId = (prefix = 'dev'): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

export interface RegisteredUser {
  userId: string;
  email: string | null;
  accessToken: string;
  refreshToken: string;
}

/**
 * Sign in a social user via the stubbed Google provider (one call mints a
 * logged-in user). Reuse the same `sub` to return the same user.
 */
export async function registerSocialUser(
  server: App,
  overrides: {
    sub?: string;
    email?: string;
    name?: string;
    emailVerified?: boolean;
  } = {},
): Promise<RegisteredUser> {
  const idToken = makeGoogleToken({
    sub: overrides.sub ?? uniqueSub(),
    email: overrides.email ?? uniqueEmail('user'),
    name: overrides.name ?? 'Test User',
    emailVerified: overrides.emailVerified ?? true,
  });
  const res = await request(server)
    .post('/v1/auth/social/google')
    .send({ idToken })
    .expect(200);
  const body = asSuccess<{
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string | null };
  }>(res.body);
  return {
    userId: body.data.user.id,
    email: body.data.user.email,
    accessToken: body.data.accessToken,
    refreshToken: body.data.refreshToken,
  };
}

export interface RegisteredGuest {
  userId: string;
  deviceId: string;
  accessToken: string;
  refreshToken: string;
}

/** Create an anonymous guest via the device-id path (one call → a logged-in guest). */
export async function registerGuest(
  server: App,
  deviceId: string = uniqueDeviceId(),
): Promise<RegisteredGuest> {
  const res = await request(server)
    .post('/v1/auth/guest')
    .send({ deviceId })
    .expect(200);
  const body = asSuccess<{
    accessToken: string;
    refreshToken: string;
    user: { id: string };
  }>(res.body);
  return {
    userId: body.data.user.id,
    deviceId,
    accessToken: body.data.accessToken,
    refreshToken: body.data.refreshToken,
  };
}
