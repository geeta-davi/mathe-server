import { Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { SOCIAL_AUTH_PROVIDERS } from './social.constants';
import type { AuthProvider } from './types/social-auth-provider.interface';

/**
 * Holds the registered social providers and resolves one by key. Adding
 * Apple/etc. is a one-line factory change — nothing here changes.
 */
@Injectable()
export class SocialAuthProviderRegistry {
  constructor(
    @Inject(SOCIAL_AUTH_PROVIDERS)
    private readonly providers: AuthProvider[],
  ) {}

  get(provider: string): AuthProvider {
    const found = this.providers.find(
      (p) => (p.provider as string) === provider,
    );
    if (!found) {
      throw new AppException(
        {
          code: 'SOCIAL_PROVIDER_UNSUPPORTED',
          message: `Unsupported social provider: ${provider}`,
        },
        400,
      );
    }
    return found;
  }
}
