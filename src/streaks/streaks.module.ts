import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { UserActivity } from './entities/user-activity.entity';
import { StreaksController } from './streaks.controller';
import { StreaksService } from './streaks.service';

/**
 * Per-user daily activity → the streak calendar + summary. PassportModule so the
 * `user-jwt` guard works; UsersModule for the user's timezone / account date.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([UserActivity]),
    PassportModule,
    UsersModule,
  ],
  controllers: [StreaksController],
  providers: [StreaksService],
  exports: [StreaksService, TypeOrmModule],
})
export class StreaksModule {}
