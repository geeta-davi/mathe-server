export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_PATTERN = /^[a-z0-9_]+$/;

/** Handles we never let users claim (impersonation / routing collisions). */
export const RESERVED_USERNAMES = new Set<string>([
  'admin',
  'administrator',
  'root',
  'support',
  'help',
  'system',
  'me',
  'you',
  'mathbooster',
  'math_booster',
  'sarkaribuddy',
  'sarkari_buddy',
  'api',
  'www',
  'mod',
  'moderator',
  'staff',
  'official',
  'null',
  'undefined',
  'leaderboard',
  'settings',
  'duel',
  'duels',
  'rank',
]);

export type UsernameRejection = 'invalid' | 'reserved';

/** Trim + lowercase (citext is case-insensitive; we store the lowered form). */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Returns null if acceptable, else why it was rejected. Input must be normalized. */
export function validateUsername(username: string): UsernameRejection | null {
  if (
    username.length < USERNAME_MIN ||
    username.length > USERNAME_MAX ||
    !USERNAME_PATTERN.test(username)
  ) {
    return 'invalid';
  }
  if (RESERVED_USERNAMES.has(username)) return 'reserved';
  return null;
}
