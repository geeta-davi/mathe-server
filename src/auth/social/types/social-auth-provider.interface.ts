import type { AuthProviderKey } from '../auth-provider.enum';

/** Normalised identity returned by a provider after verifying its token. */
export interface SocialIdentity {
  provider: AuthProviderKey;
  /** Stable subject id from the IdP (Google `sub`). The identity key. */
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  raw?: Record<string, unknown>;
}

/**
 * A pluggable social-login verifier. Validates the client-issued token and maps
 * the IdP payload to a `SocialIdentity`. Throw
 * `AppException('SOCIAL_TOKEN_INVALID', 401)` on any verification failure.
 */
export interface AuthProvider {
  readonly provider: AuthProviderKey;
  verify(idToken: string): Promise<SocialIdentity>;
}
