import { Global, Module } from '@nestjs/common';
import { HashService } from './hash.service';
import { PasswordService } from './password.service';

/**
 * Cross-cutting cryptographic helpers. Global so any feature can inject
 * `HashService` (opaque tokens) or `PasswordService` (Argon2id password hashing,
 * used by platform-staff auth) without importing this module.
 */
@Global()
@Module({
  providers: [HashService, PasswordService],
  exports: [HashService, PasswordService],
})
export class SecurityModule {}
