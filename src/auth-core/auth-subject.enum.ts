/**
 * The kinds of identity that can authenticate. Shared by the session store
 * (Redis) so the same primitives serve every actor. End-users sign in with a
 * social IdP (USER); platform staff sign in with email + password (STAFF).
 */
export enum AuthSubject {
  USER = 'user',
  STAFF = 'staff',
}
