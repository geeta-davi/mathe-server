import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Password hashing for password-backed actors (platform staff). Argon2id with
 * library defaults; `verify` reads the cost params from the stored hash, so the
 * defaults can be raised later without breaking existing hashes.
 */
@Injectable()
export class PasswordService {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  /** Returns false on any verification error (e.g. a malformed stored hash). */
  verify(hash: string, plain: string): Promise<boolean> {
    return argon2.verify(hash, plain).catch(() => false);
  }
}
