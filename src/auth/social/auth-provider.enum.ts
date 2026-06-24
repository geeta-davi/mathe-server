/**
 * Social identity providers. Google ships first; adding a provider is: extend
 * this enum + the DB `auth_provider_enum`, implement an `AuthProvider`, and
 * register it in the `SOCIAL_AUTH_PROVIDERS` factory. Apple is next.
 */
export enum AuthProviderKey {
  GOOGLE = 'google',
  APPLE = 'apple',
  /**
   * Anonymous guest. `providerUserId` is a client-generated device id (not a
   * verified token), so this provider is NOT in the social registry — only the
   * guest login/upgrade service path uses it.
   */
  DEVICE = 'device',
}
