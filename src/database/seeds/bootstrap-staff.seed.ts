import { INestApplicationContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  PlatformStaff,
  StaffStatus,
} from '../../admin/entities/platform-staff.entity';
import type { EnvVars } from '../../config/env.validation';
import { PasswordService } from '../../security/password.service';

/**
 * Idempotently create the first SUPER_ADMIN from ADMIN_BOOTSTRAP_EMAIL /
 * ADMIN_BOOTSTRAP_PASSWORD. Skips if those are unset or the account already exists.
 * Returns true only when a row was created.
 */
export async function seedBootstrapStaff(
  app: INestApplicationContext,
): Promise<boolean> {
  const config = app.get<ConfigService<EnvVars, true>>(ConfigService);
  const email = config.get('ADMIN_BOOTSTRAP_EMAIL', { infer: true });
  const password = config.get('ADMIN_BOOTSTRAP_PASSWORD', { infer: true });
  if (!email || !password) {
    console.warn(
      'Skipping staff bootstrap — ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD not set.',
    );
    return false;
  }

  const repo = app.get<Repository<PlatformStaff>>(
    getRepositoryToken(PlatformStaff),
  );
  const normalized = email.trim().toLowerCase();
  if (await repo.findOne({ where: { email: normalized } })) return false;

  const passwords = app.get(PasswordService);
  await repo.save(
    repo.create({
      email: normalized,
      passwordHash: await passwords.hash(password),
      fullName: 'Admin',
      status: StaffStatus.ACTIVE,
    }),
  );
  return true;
}
