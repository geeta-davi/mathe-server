import { Global, Module } from '@nestjs/common';
import { HashService } from './hash.service';

/**
 * Cross-cutting cryptographic helpers. Global so any feature can inject
 * `HashService` without importing this module. (Password hashing returns when
 * password-backed actors — e.g. staff — are added.)
 */
@Global()
@Module({
  providers: [HashService],
  exports: [HashService],
})
export class SecurityModule {}
