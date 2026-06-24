/**
 * Social identity providers. Google ships first; adding a provider is: extend
 * this enum + the DB `auth_provider_enum`, implement an `AuthProvider`, and
 * register it in the `SOCIAL_AUTH_PROVIDERS` factory. Apple is next.
 */
export enum AuthProviderKey {
  GOOGLE = 'google',
  APPLE = 'apple',
}
