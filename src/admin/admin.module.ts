import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { EnvVars } from '../config/env.validation';
import { SessionsModule } from '../sessions/sessions.module';
import { UsersModule } from '../users/users.module';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminUsersController } from './admin-users.controller';
import { PlatformStaff } from './entities/platform-staff.entity';
import { StaffJwtGuard } from './guards/staff-jwt.guard';
import { StaffJwtStrategy } from './strategies/staff-jwt.strategy';

/**
 * Platform-staff (admin dashboard) auth. Its own JWT secret + the STAFF session
 * subject keep it fully separate from end-user auth. Guards/strategy are exported
 * so future admin feature modules can host routes behind `@StaffAuth(...)`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([PlatformStaff]),
    UsersModule,
    SessionsModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvVars, true>) => ({
        secret: config.get('ADMIN_JWT_ACCESS_SECRET', { infer: true }),
        signOptions: {
          expiresIn: config.get('ADMIN_JWT_ACCESS_TTL', { infer: true }),
        },
      }),
    }),
  ],
  controllers: [AdminAuthController, AdminUsersController],
  providers: [AdminAuthService, StaffJwtStrategy, StaffJwtGuard],
  exports: [PassportModule, StaffJwtGuard, TypeOrmModule],
})
export class AdminModule {}
