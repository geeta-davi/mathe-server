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
import { LocaleResolverService } from '../geo/locale-resolver.service';
import { SessionStore } from '../sessions/session-store.service';
import { User, UserStatus } from '../users/entities/user.entity';
import { presentUser, type UserProfile } from '../users/user-profile';
import { AuthIdentity } from './entities/auth-identity.entity';
import { AuthProviderKey } from './social/auth-provider.enum';
import { SocialAuthProviderRegistry } from './social/social-auth-provider.registry';
import type { SocialIdentity } from './social/types/social-auth-provider.interface';
import type { JwtPayload } from './types/jwt-payload';

const PG_UNIQUE_VIOLATION = '23505';

/** Device locale hints (from the client) carried into the login flow. */
export interface LoginLocaleHints {
  country?: string | null;
  timezone?: string | null;
  headers?: Record<string, unknown> | null;
}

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
    private readonly localeResolver: LocaleResolverService,
    private readonly logger: AppLogger,
  ) {}

  async loginWithProvider(
    provider: string,
    idToken: string,
    ctx: AuthContext,
    hints?: LoginLocaleHints,
  ): Promise<TokenPair & { user: UserProfile }> {
    const identity = await this.registry.get(provider).verify(idToken);
    const user = await this.findOrCreateUser(identity);
    this.assertLoginable(user);
    const locale = this.localePatch(ctx, hints);
    await this.users.update(
      { id: user.id },
      { lastLoginAt: new Date(), ...locale },
    );
    Object.assign(user, locale);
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

  /**
   * "Explore as guest": find-or-create an anonymous user keyed by the client's
   * device id and issue the same session a social login would. Idempotent per
   * device, so a returning guest gets the same account back.
   */
  async loginAsGuest(
    deviceId: string,
    ctx: AuthContext,
    hints?: LoginLocaleHints,
  ): Promise<TokenPair & { user: UserProfile }> {
    const user = await this.findOrCreateGuest(deviceId);
    this.assertLoginable(user);
    const locale = this.localePatch(ctx, hints);
    await this.users.update(
      { id: user.id },
      { lastLoginAt: new Date(), ...locale },
    );
    Object.assign(user, locale);
    const tokens = await this.issueTokens(user, ctx);
    this.logger.log(
      { event: 'auth.guest.login', id: user.id, ip: ctx.ip },
      'Auth',
    );
    return { ...tokens, user: presentUser(user) };
  }

  /**
   * Upgrade a logged-in guest by linking a social identity. If the social account
   * is NEW it links onto the guest in place (all guest data preserved → `linked`);
   * if it ALREADY belongs to another user we sign into that account and discard the
   * guest (`switched_existing`).
   */
  async upgradeGuest(
    guestUserId: string,
    guestSessionId: string,
    provider: string,
    idToken: string,
    ctx: AuthContext,
    hints?: LoginLocaleHints,
  ): Promise<
    TokenPair & {
      user: UserProfile;
      outcome: 'linked' | 'switched_existing';
    }
  > {
    const guest = await this.loadUser(guestUserId);
    if (!guest.isGuest) {
      throw new AppException(
        { code: 'NOT_A_GUEST', message: 'This account is already registered' },
        409,
      );
    }
    const identity = await this.registry.get(provider).verify(idToken);
    const locale = this.localePatch(ctx, hints);

    const existing = await this.identities.findOne({
      where: {
        provider: identity.provider,
        providerUserId: identity.providerUserId,
      },
    });

    if (existing && existing.userId !== guestUserId) {
      // The social account already exists → sign into it, discard the guest.
      const target = await this.loadUser(existing.userId);
      this.assertLoginable(target);
      await this.identities.update(
        { id: existing.id },
        {
          lastUsedAt: new Date(),
          email: identity.email,
          displayName: identity.displayName,
          avatarUrl: identity.avatarUrl,
        },
      );
      await this.users.update(
        { id: target.id },
        { lastLoginAt: new Date(), ...locale },
      );
      Object.assign(target, locale);
      await this.sessions.revoke(guestSessionId);
      await this.identities.softDelete({
        userId: guestUserId,
        provider: AuthProviderKey.DEVICE,
      });
      await this.users.softDelete({ id: guestUserId });
      const tokens = await this.issueTokens(target, ctx);
      this.logger.log(
        { event: 'auth.guest.upgrade', outcome: 'switched', id: target.id },
        'Auth',
      );
      return {
        ...tokens,
        user: presentUser(target),
        outcome: 'switched_existing',
      };
    }

    // New social identity → link it onto the guest in place (data preserved).
    const upgraded = await this.linkIdentityToGuest(guest, identity);
    if (Object.keys(locale).length > 0) {
      await this.users.update({ id: upgraded.id }, locale);
      Object.assign(upgraded, locale);
    }
    this.assertLoginable(upgraded);
    await this.sessions.revoke(guestSessionId);
    const tokens = await this.issueTokens(upgraded, ctx);
    this.logger.log(
      {
        event: 'auth.guest.upgrade',
        outcome: 'linked',
        id: upgraded.id,
        provider,
      },
      'Auth',
    );
    return { ...tokens, user: presentUser(upgraded), outcome: 'linked' };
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

  private async findOrCreateGuest(deviceId: string): Promise<User> {
    const existing = await this.identities.findOne({
      where: { provider: AuthProviderKey.DEVICE, providerUserId: deviceId },
    });
    if (existing) {
      const user = await this.loadUser(existing.userId);
      if (user.isGuest) {
        await this.identities.update(
          { id: existing.id },
          { lastUsedAt: new Date() },
        );
        return user;
      }
      // The device already upgraded to a real account; "guest" should start
      // fresh, so retire the device link (frees the id) and mint a new guest.
      await this.identities.softDelete({ id: existing.id });
    }

    try {
      return await this.createGuestWithDevice(deviceId);
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string }).code === PG_UNIQUE_VIOLATION
      ) {
        const again = await this.identities.findOne({
          where: { provider: AuthProviderKey.DEVICE, providerUserId: deviceId },
        });
        if (again) return this.loadUser(again.userId);
      }
      throw err;
    }
  }

  private createGuestWithDevice(deviceId: string): Promise<User> {
    return this.dataSource.transaction(async (em) => {
      const userRepo = em.getRepository(User);
      const identityRepo = em.getRepository(AuthIdentity);
      const user = await userRepo.save(
        userRepo.create({
          isGuest: true,
          status: UserStatus.ACTIVE,
          // Guests skip onboarding — they explore immediately, name themselves later.
          onboardingCompletedAt: new Date(),
        }),
      );
      await identityRepo.save(
        identityRepo.create({
          userId: user.id,
          provider: AuthProviderKey.DEVICE,
          providerUserId: deviceId,
          lastUsedAt: new Date(),
        }),
      );
      return user;
    });
  }

  /** Attach a verified social identity to an existing guest, in place. */
  private linkIdentityToGuest(
    guest: User,
    identity: SocialIdentity,
  ): Promise<User> {
    return this.dataSource.transaction(async (em) => {
      const userRepo = em.getRepository(User);
      const identityRepo = em.getRepository(AuthIdentity);

      // Only claim the email if no other user already owns it (citext-unique).
      let email = guest.email;
      let emailVerified = guest.emailVerified;
      if (!email && identity.email) {
        const taken = await userRepo.findOne({
          where: { email: identity.email },
        });
        if (!taken) {
          email = identity.email;
          emailVerified = identity.emailVerified;
        }
      }

      await userRepo.update(
        { id: guest.id },
        {
          isGuest: false,
          email,
          emailVerified,
          displayName: guest.displayName ?? identity.displayName,
          avatarUrl: guest.avatarUrl ?? identity.avatarUrl,
          lastLoginAt: new Date(),
        },
      );
      await identityRepo.save(
        identityRepo.create({
          userId: guest.id,
          provider: identity.provider,
          providerUserId: identity.providerUserId,
          email: identity.email,
          displayName: identity.displayName,
          avatarUrl: identity.avatarUrl,
          lastUsedAt: new Date(),
        }),
      );
      const updated = await userRepo.findOne({ where: { id: guest.id } });
      if (!updated) {
        throw new AppException(
          { code: 'USER_NOT_FOUND', message: 'Upgraded user not found' },
          500,
        );
      }
      return updated;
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

  /**
   * Resolve device locale hints (+ IP fallback) into a partial User update. Only
   * includes keys we actually resolved, so a login never overwrites a known
   * country/timezone with null.
   */
  private localePatch(
    ctx: AuthContext,
    hints?: LoginLocaleHints,
  ): Partial<Pick<User, 'country' | 'timezone'>> {
    const { country, timezone } = this.localeResolver.resolve({
      deviceCountry: hints?.country,
      deviceTimezone: hints?.timezone,
      headers: hints?.headers,
      ip: ctx.ip,
    });
    const patch: Partial<Pick<User, 'country' | 'timezone'>> = {};
    if (country) patch.country = country;
    if (timezone) patch.timezone = timezone;
    return patch;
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
