import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { Repository } from 'typeorm';
import {
  PlatformStaff,
  StaffStatus,
} from '../../src/admin/entities/platform-staff.entity';
import { PasswordService } from '../../src/security/password.service';
import { asSuccess } from './envelope';

type TestApp = INestApplication<App>;

const DEFAULT_PASSWORD = 'password123';

export const uniqueStaffEmail = (prefix = 'staff'): string =>
  `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com`;

export interface SeededStaff {
  id: string;
  email: string;
  password: string;
}

/** Create an ACTIVE staff member directly (bypasses invite) ready to log in. */
export async function createStaff(
  app: TestApp,
  opts: { email?: string; password?: string; status?: StaffStatus } = {},
): Promise<SeededStaff> {
  const repo = app.get<Repository<PlatformStaff>>(
    getRepositoryToken(PlatformStaff),
  );
  const passwords = app.get(PasswordService);
  const email = (opts.email ?? uniqueStaffEmail()).toLowerCase();
  const password = opts.password ?? DEFAULT_PASSWORD;
  const saved = await repo.save(
    repo.create({
      email,
      passwordHash: await passwords.hash(password),
      fullName: 'Test Staff',
      status: opts.status ?? StaffStatus.ACTIVE,
    }),
  );
  return { id: saved.id, email, password };
}

export interface StaffSession {
  accessToken: string;
  refreshToken: string;
}

export async function loginStaff(
  app: TestApp,
  email: string,
  password = DEFAULT_PASSWORD,
): Promise<StaffSession> {
  const res = await request(app.getHttpServer())
    .post('/v1/admin/auth/login')
    .send({ email, password })
    .expect(200);
  const body = asSuccess<StaffSession>(res.body);
  return {
    accessToken: body.data.accessToken,
    refreshToken: body.data.refreshToken,
  };
}
