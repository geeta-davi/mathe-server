import { User, UserStatus } from '../users/entities/user.entity';

/**
 * Staff-facing view of a user for the admin dashboard. Wider than the public
 * `UserProfile` — exposes internal flags (status, isGuest, isPaid) and signup/region
 * metadata staff need, but never secrets. Streak/level are intentionally absent
 * (those systems aren't built yet; the UI renders them as placeholders).
 */
export interface AdminUserView {
  id: string;
  email: string | null;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  isGuest: boolean;
  isPaid: boolean;
  country: string | null;
  timezone: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export function presentAdminUser(u: User): AdminUserView {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    username: u.username,
    avatarUrl: u.avatarUrl,
    status: u.status,
    isGuest: u.isGuest,
    isPaid: u.isPaid,
    country: u.country,
    timezone: u.timezone,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}
