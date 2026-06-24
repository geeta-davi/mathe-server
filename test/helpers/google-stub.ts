import { AuthProviderKey } from '../../src/auth/social/auth-provider.enum';
import type {
  AuthProvider,
  SocialIdentity,
} from '../../src/auth/social/types/social-auth-provider.interface';
import { AppException } from '../../src/common/exceptions/app.exception';

/**
 * Stubs `GoogleAuthProvider` for e2e — there are no live Google ID tokens in the
 * suite. `createTestApp` overrides the real provider with this one, so a test
 * "ID token" is just a JSON-encoded `FakeGoogleToken`. Anything that isn't valid
 * JSON with a `sub` is rejected exactly like a bad token (401).
 */
export interface FakeGoogleToken {
  sub: string;
  email?: string | null;
  emailVerified?: boolean;
  name?: string | null;
  picture?: string | null;
}

export function makeGoogleToken(token: FakeGoogleToken): string {
  return JSON.stringify(token);
}

export const fakeGoogleProvider: AuthProvider = {
  provider: AuthProviderKey.GOOGLE,
  verify(idToken: string): Promise<SocialIdentity> {
    let parsed: FakeGoogleToken;
    try {
      parsed = JSON.parse(idToken) as FakeGoogleToken;
    } catch {
      return Promise.reject(invalidToken());
    }
    if (!parsed || typeof parsed.sub !== 'string' || parsed.sub.length === 0) {
      return Promise.reject(invalidToken());
    }
    return Promise.resolve({
      provider: AuthProviderKey.GOOGLE,
      providerUserId: parsed.sub,
      email: parsed.email ?? null,
      emailVerified: parsed.emailVerified ?? true,
      displayName: parsed.name ?? null,
      avatarUrl: parsed.picture ?? null,
    });
  },
};

function invalidToken(): AppException {
  return new AppException(
    { code: 'SOCIAL_TOKEN_INVALID', message: 'Invalid Google ID token' },
    401,
  );
}
