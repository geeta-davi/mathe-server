import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { EnvVars } from '../config/env.validation';
import { GeoModule } from '../geo/geo.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthIdentity } from './entities/auth-identity.entity';
import { GoogleAuthProvider } from './social/providers/google-auth.provider';
import { SocialAuthProviderRegistry } from './social/social-auth-provider.registry';
import { SOCIAL_AUTH_PROVIDERS } from './social/social.constants';
import type { AuthProvider } from './social/types/social-auth-provider.interface';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    // UsersModule exports the User repo (TypeOrmModule); AuthIdentity is local.
    UsersModule,
    TypeOrmModule.forFeature([AuthIdentity]),
    GeoModule,
    SessionsModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvVars, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: {
          expiresIn: config.get('JWT_ACCESS_TTL', { infer: true }),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    SocialAuthProviderRegistry,
    GoogleAuthProvider,
    {
      // Register social providers here — add Apple next; nothing else changes.
      provide: SOCIAL_AUTH_PROVIDERS,
      inject: [GoogleAuthProvider],
      useFactory: (google: GoogleAuthProvider): AuthProvider[] => [google],
    },
  ],
  exports: [PassportModule, AuthService],
})
export class AuthModule {}
