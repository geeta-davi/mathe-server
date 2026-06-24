import { User } from './entities/user.entity';

/** Safe public shape of a user returned to the client (no status/internal fields). */
export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  /** True until the user completes or skips profile setup. */
  needsOnboarding: boolean;
  /** True once a username has been claimed. */
  profileComplete: boolean;
  /** True for an anonymous guest until they link a social identity. */
  isGuest: boolean;
  createdAt: Date;
}

export function presentUser(u: User): UserProfile {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    username: u.username,
    avatarUrl: u.avatarUrl,
    needsOnboarding: u.onboardingCompletedAt == null,
    profileComplete: u.username != null,
    isGuest: u.isGuest,
    createdAt: u.createdAt,
  };
}
