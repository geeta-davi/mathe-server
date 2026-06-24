import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { AppException } from '../../../common/exceptions/app.exception';
import type { EnvVars } from '../../../config/env.validation';
import { AuthProviderKey } from '../auth-provider.enum';
import type {
  AuthProvider,
  SocialIdentity,
} from '../types/social-auth-provider.interface';

/**
 * Verifies a Google ID token (the mobile client signs in with Google and posts
 * the ID token here). `audience` is the comma-separated `GOOGLE_CLIENT_IDS`, so
 * the iOS/Android/web client IDs all validate against the same backend.
 */
@Injectable()
export class GoogleAuthProvider implements AuthProvider {
  readonly provider = AuthProviderKey.GOOGLE;
  private readonly client = new OAuth2Client();
  private readonly audience: string[];

  constructor(config: ConfigService<EnvVars, true>) {
    this.audience = config
      .get('GOOGLE_CLIENT_IDS', { infer: true })
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }

  async verify(idToken: string): Promise<SocialIdentity> {
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.audience,
      });
      const payload = ticket.getPayload();
      if (!payload?.sub) {
        throw new Error('Google token payload missing subject');
      }
      return {
        provider: AuthProviderKey.GOOGLE,
        providerUserId: payload.sub,
        email: payload.email ?? null,
        emailVerified: payload.email_verified ?? false,
        displayName: payload.name ?? null,
        avatarUrl: payload.picture ?? null,
        raw: payload as unknown as Record<string, unknown>,
      };
    } catch {
      throw new AppException(
        { code: 'SOCIAL_TOKEN_INVALID', message: 'Invalid Google ID token' },
        401,
      );
    }
  }
}
