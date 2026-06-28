import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { paginate } from '../common/types/pagination';
import { UsersService } from '../users/users.service';
import { presentAdminUser } from './admin-user-view';
import { StaffAuth } from './decorators/staff-auth.decorator';
import { UsersQueryDto } from './dto/users-query.dto';

/**
 * Read-only user listing for the admin dashboard. Behind `@StaffAuth()` — staff JWT
 * only; end-user tokens are rejected by the separate `staff-jwt` strategy.
 *
 * The paid/pro flag is NOT set here — it's flipped server-side by the payment
 * webhook after a verified purchase (see `UsersService.setPaid`).
 */
@ApiTags('admin-users')
@StaffAuth()
@Controller({ path: 'admin/users', version: '1' })
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  async list(@Query() q: UsersQueryDto) {
    const [rows, total] = await this.users.listForAdmin({
      skip: q.skip,
      take: q.take,
      search: q.search,
    });
    return paginate(rows.map(presentAdminUser), total, {
      page: q.page,
      pageSize: q.pageSize,
    });
  }
}
