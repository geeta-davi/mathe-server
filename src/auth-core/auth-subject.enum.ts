/**
 * The kinds of identity that can authenticate. Shared by the session store
 * (Redis) so the same primitives serve every actor. End-users sign in with a
 * social IdP (USER); STAFF is added when the admin surface returns.
 */
export enum AuthSubject {
  USER = 'user',
}
