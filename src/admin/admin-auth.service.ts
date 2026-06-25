import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthSubject } from '../auth-core/auth-subject.enum';
import type { AuthContext, TokenPair } from '../auth-core/auth.types';
import { AppException } from '../common/exceptions/app.exception';
import { AppLogger } from '../common/logger/app-logger.service';
import { PasswordService } from '../security/password.service';
import { SessionStore } from '../sessions/session-store.service';
import { PlatformStaff, StaffStatus } from './entities/platform-staff.entity';
import { presentStaff, type StaffProfile } from './staff-profile';
import type { StaffJwtPayload } from './types/staff-jwt-payload';

/**
 * Platform-staff authentication. Mirrors the end-user `AuthService` shape, but
 * password-backed (Argon2id) and keyed to a separate JWT secret + the STAFF
 * session subject. Refresh rotation / reuse-detection / instant logout are reused
 * from `SessionStore`.
 */
@Injectable()
export class AdminAuthService {
  constructor(
    @InjectRepository(PlatformStaff)
    private readonly staff: Repository<PlatformStaff>,
    private readonly sessions: SessionStore,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
    private readonly logger: AppLogger,
  ) {}

  async login(
    email: string,
    password: string,
    ctx: AuthContext,
  ): Promise<TokenPair & { staff: StaffProfile }> {
    const staff = await this.staff.findOne({ where: { email } });
    // Same error whether the email is unknown or the password is wrong.
    const invalid = () =>
      new AppException(
        { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
        401,
      );
    if (!staff || !staff.passwordHash) throw invalid();
    if (!(await this.passwords.verify(staff.passwordHash, password))) {
      throw invalid();
    }
    if (staff.status !== StaffStatus.ACTIVE) {
      throw new AppException(
        {
          code: 'ACCOUNT_SUSPENDED',
          message: 'This staff account is not active',
        },
        403,
      );
    }
    await this.staff.update({ id: staff.id }, { lastLoginAt: new Date() });
    const tokens = await this.issueTokens(staff, ctx);
    this.logger.log(
      { event: 'admin.login', id: staff.id, ip: ctx.ip },
      'AdminAuth',
    );
    return { ...tokens, staff: presentStaff(staff) };
  }

  async me(id: string): Promise<StaffProfile> {
    const staff = await this.staff.findOne({ where: { id } });
    if (!staff) {
      throw new AppException(
        { code: 'STAFF_NOT_FOUND', message: 'Staff not found' },
        404,
      );
    }
    return presentStaff(staff);
  }

  async refresh(refreshToken: string, ctx: AuthContext): Promise<TokenPair> {
    const rotated = await this.sessions.rotate(
      refreshToken,
      AuthSubject.STAFF,
      ctx,
    );
    const staff = await this.staff.findOne({
      where: { id: rotated.subjectId },
    });
    if (!staff || staff.status !== StaffStatus.ACTIVE) {
      await this.sessions.revoke(rotated.sid);
      throw new AppException(
        { code: 'SESSION_INVALID', message: 'Invalid or expired session' },
        401,
      );
    }
    return {
      accessToken: this.signAccess(staff, rotated.sid),
      refreshToken: rotated.refreshToken,
    };
  }

  async logout(sid: string): Promise<void> {
    await this.sessions.revoke(sid);
  }

  private signAccess(staff: PlatformStaff, sid: string): string {
    const payload: StaffJwtPayload = {
      sub: staff.id,
      email: staff.email,
      typ: 'staff',
      sid,
    };
    return this.jwt.sign(payload);
  }

  private async issueTokens(
    staff: PlatformStaff,
    ctx: AuthContext,
  ): Promise<TokenPair> {
    const { sid, refreshToken } = await this.sessions.issue(
      AuthSubject.STAFF,
      staff.id,
      ctx,
    );
    return { accessToken: this.signAccess(staff, sid), refreshToken };
  }
}
