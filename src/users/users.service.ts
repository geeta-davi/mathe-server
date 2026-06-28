import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { AppException } from '../common/exceptions/app.exception';
import { StorageService } from '../storage/storage.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User } from './entities/user.entity';
import { normalizeUsername, validateUsername } from './username.rules';

const PG_UNIQUE_VIOLATION = '23505';

export interface UsernameAvailability {
  available: boolean;
  reason?: 'taken' | 'invalid' | 'reserved';
}

/**
 * Profile data-access for the authenticated user (the onboarding surface). User
 * creation happens in the auth find-or-create flow; there is no public CRUD.
 */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly storage: StorageService,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.users.findOne({ where: { id } });
  }

  async getById(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new AppException(
        { code: 'USER_NOT_FOUND', message: 'User not found' },
        404,
      );
    }
    return user;
  }

  /**
   * Paginated user listing for the admin dashboard (newest first). Optional
   * `search` matches email / displayName / username (case-insensitive via citext).
   * Soft-deleted users are excluded by TypeORM's default scope.
   */
  listForAdmin(q: {
    skip: number;
    take: number;
    search?: string;
  }): Promise<[User[], number]> {
    const qb = this.users
      .createQueryBuilder('u')
      .orderBy('u.createdAt', 'DESC')
      .skip(q.skip)
      .take(q.take);
    if (q.search) {
      qb.andWhere(
        '(u.email ILIKE :s OR u.displayName ILIKE :s OR u.username ILIKE :s)',
        { s: `%${q.search}%` },
      );
    }
    return qb.getManyAndCount();
  }

  /** Live availability check for the onboarding username field (never throws). */
  async checkUsername(rawUsername: string): Promise<UsernameAvailability> {
    const username = normalizeUsername(rawUsername);
    const rejection = validateUsername(username);
    if (rejection) return { available: false, reason: rejection };
    const existing = await this.users.findOne({ where: { username } });
    return existing
      ? { available: false, reason: 'taken' }
      : { available: true };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<User> {
    const user = await this.getById(userId);

    if (dto.avatarUrl !== undefined) {
      await this.storage.assertUsableAvatarUrl(dto.avatarUrl);
      user.avatarUrl = dto.avatarUrl;
    }
    if (dto.displayName !== undefined) {
      user.displayName = dto.displayName;
    }
    if (dto.username !== undefined) {
      const username = normalizeUsername(dto.username);
      // v1: a username can't be changed once claimed (anti-impersonation).
      if (user.username && user.username.toLowerCase() !== username) {
        throw new AppException(
          {
            code: 'USERNAME_ALREADY_SET',
            message: 'Username cannot be changed',
          },
          409,
        );
      }
      const rejection = validateUsername(username);
      if (rejection === 'reserved') {
        throw new AppException(
          { code: 'USERNAME_RESERVED', message: 'This username is reserved' },
          422,
        );
      }
      if (rejection === 'invalid') {
        throw new AppException(
          { code: 'USERNAME_INVALID', message: 'Invalid username' },
          422,
        );
      }
      user.username = username;
      if (!user.onboardingCompletedAt) user.onboardingCompletedAt = new Date();
    }

    try {
      return await this.users.save(user);
    } catch (err) {
      // Concurrent claim of the same handle — unique index settles it.
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string }).code === PG_UNIQUE_VIOLATION
      ) {
        throw new AppException(
          { code: 'USERNAME_TAKEN', message: 'This username is taken' },
          409,
        );
      }
      throw err;
    }
  }

  /**
   * Set a user's paid (ad-free) plan flag. The single writer for `isPaid`, called
   * by the **payment webhook** after a verified purchase (provider receipt / store
   * notification → verify → `setPaid`). Not exposed as an admin/user endpoint.
   * `isPaid` gates ads on the client.
   */
  async setPaid(userId: string, isPaid: boolean): Promise<User> {
    const user = await this.getById(userId);
    user.isPaid = isPaid;
    return this.users.save(user);
  }

  /** "Skip for now": mark onboarding done without claiming a username. */
  async skipOnboarding(userId: string): Promise<User> {
    const user = await this.getById(userId);
    if (!user.onboardingCompletedAt) {
      user.onboardingCompletedAt = new Date();
      await this.users.save(user);
    }
    return user;
  }
}
