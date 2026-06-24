import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { AuthSubject } from '../auth-core/auth-subject.enum';
import type { AuthContext, TokenPair } from '../auth-core/auth.types';
import { AppException } from '../common/exceptions/app.exception';
import { AppLogger } from '../common/logger/app-logger.service';
import type { EnvVars } from '../config/env.validation';
import { SessionStore } from '../sessions/session-store.service';
import { User, UserStatus } from '../users/entities/user.entity';
import { presentUser, type UserProfile } from '../users/user-profile';
import { AuthIdentity } from './entities/auth-identity.entity';
import { SocialAuthProviderRegistry } from './social/social-auth-provider.registry';
import type { SocialIdentity } from './social/types/social-auth-provider.interface';
import type { JwtPayload } from './types/jwt-payload';

const PG_UNIQUE_VIOLATION = '23505';

/**
 * End-user authentication via social providers. The registry verifies the IdP
 * token; this service maps the verified identity to a user (find-or-create) and
 * issues a Redis-backed session + JWT. Refresh rotation / reuse-detection /
 * instant logout all live in `SessionStore`, so this stays provider-agnostic.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly registry: SocialAuthProviderRegistry,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(AuthIdentity)
    private readonly identities: Repository<AuthIdentity>,
    private readonly dataSource: DataSource,
    private readonly sessions: SessionStore,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvVars, true>,
    private readonly logger: AppLogger,
  ) {}

  async loginWithProvider(
    provider: string,
    idToken: string,
    ctx: AuthContext,
  ): Promise<TokenPair & { user: UserProfile }> {
    const identity = await this.registry.get(provider).verify(idToken);
    const user = await this.findOrCreateUser(identity);
    this.assertLoginable(user);
    await this.users.update({ id: user.id }, { lastLoginAt: new Date() });
    const tokens = await this.issueTokens(user, ctx);
    this.logger.log(
      { event: 'auth.social.login', provider, id: user.id, ip: ctx.ip },
      'Auth',
    );
    return { ...tokens, user: presentUser(user) };
  }

  async refresh(refreshToken: string, ctx: AuthContext): Promise<TokenPair> {
    const rotated = await this.sessions.rotate(
      refreshToken,
      AuthSubject.USER,
      ctx,
    );
    const user = await this.users.findOne({ where: { id: rotated.subjectId } });
    if (!user || user.status !== UserStatus.ACTIVE) {
      await this.sessions.revoke(rotated.sid);
      throw new AppException(
        { code: 'SESSION_INVALID', message: 'Invalid or expired session' },
        401,
      );
    }
    return {
      accessToken: this.signAccess(user, rotated.sid),
      refreshToken: rotated.refreshToken,
    };
  }

  async logout(sid: string): Promise<void> {
    await this.sessions.revoke(sid);
  }

  async me(id: string): Promise<UserProfile> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) {
      throw new AppException(
        { code: 'USER_NOT_FOUND', message: 'User not found' },
        404,
      );
    }
    return presentUser(user);
  }

  /* ------------------------------ internals ------------------------------ */

  private async findOrCreateUser(identity: SocialIdentity): Promise<User> {
    const existing = await this.identities.findOne({
      where: {
        provider: identity.provider,
        providerUserId: identity.providerUserId,
      },
    });
    if (existing) {
      await this.identities.update(
        { id: existing.id },
        {
          lastUsedAt: new Date(),
          email: identity.email,
          displayName: identity.displayName,
          avatarUrl: identity.avatarUrl,
        },
      );
      return this.loadUser(existing.userId);
    }

    try {
      return await this.createUserWithIdentity(identity);
    } catch (err) {
      // Concurrent first-logins race past the find check; the unique
      // (provider, providerUserId) index settles it — re-read the winner.
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string }).code === PG_UNIQUE_VIOLATION
      ) {
        const again = await this.identities.findOne({
          where: {
            provider: identity.provider,
            providerUserId: identity.providerUserId,
          },
        });
        if (again) return this.loadUser(again.userId);
      }
      throw err;
    }
  }

  private createUserWithIdentity(identity: SocialIdentity): Promise<User> {
    const linkByEmail = this.config.get('AUTH_LINK_BY_EMAIL', { infer: true });
    return this.dataSource.transaction(async (em) => {
      const userRepo = em.getRepository(User);
      const identityRepo = em.getRepository(AuthIdentity);

      let user: User | null = null;
      if (linkByEmail && identity.email && identity.emailVerified) {
        user = await userRepo.findOne({ where: { email: identity.email } });
      }
      if (!user) {
        user = await userRepo.save(
          userRepo.create({
            email: identity.email,
            emailVerified: identity.emailVerified,
            // Seed the leaderboard name from the IdP; user can change it later.
            displayName: identity.displayName,
            status: UserStatus.ACTIVE,
          }),
        );
      }
      await identityRepo.save(
        identityRepo.create({
          userId: user.id,
          provider: identity.provider,
          providerUserId: identity.providerUserId,
          email: identity.email,
          displayName: identity.displayName,
          avatarUrl: identity.avatarUrl,
          lastUsedAt: new Date(),
        }),
      );
      return user;
    });
  }

  private async loadUser(id: string): Promise<User> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) {
      throw new AppException(
        { code: 'USER_NOT_FOUND', message: 'Linked user not found' },
        500,
      );
    }
    return user;
  }

  private assertLoginable(user: User): void {
    if (user.status !== UserStatus.ACTIVE) {
      throw new AppException(
        { code: 'ACCOUNT_SUSPENDED', message: 'Account is not active' },
        403,
      );
    }
  }

  private signAccess(user: User, sid: string): string {
    const payload: JwtPayload = { sub: user.id, typ: 'user', sid };
    return this.jwt.sign(payload);
  }

  private async issueTokens(user: User, ctx: AuthContext): Promise<TokenPair> {
    const { sid, refreshToken } = await this.sessions.issue(
      AuthSubject.USER,
      user.id,
      ctx,
    );
    return { accessToken: this.signAccess(user, sid), refreshToken };
  }
}
