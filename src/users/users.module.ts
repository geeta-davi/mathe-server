import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageModule } from '../storage/storage.module';
import { User } from './entities/user.entity';
import { MeController } from './me.controller';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  // PassportModule so the `user-jwt` guard works on /me + /users routes (the
  // strategy itself is registered by AuthModule). StorageModule for avatars.
  imports: [TypeOrmModule.forFeature([User]), PassportModule, StorageModule],
  controllers: [MeController, UsersController],
  providers: [UsersService],
  // Export the User repo (TypeOrmModule) so AuthModule's find-or-create can use it.
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule {}
