import { PlatformStaff, StaffStatus } from './entities/platform-staff.entity';

/** Safe public shape of a staff member (never exposes passwordHash / invite token). */
export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  status: StaffStatus;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export function presentStaff(s: PlatformStaff): StaffProfile {
  return {
    id: s.id,
    email: s.email,
    fullName: s.fullName,
    status: s.status,
    lastLoginAt: s.lastLoginAt,
    createdAt: s.createdAt,
  };
}
