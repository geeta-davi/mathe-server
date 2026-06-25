import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { StaffJwtGuard } from '../guards/staff-jwt.guard';

/** Protect a route for platform staff — i.e. a logged-in admin. */
export function StaffAuth() {
  return applyDecorators(UseGuards(StaffJwtGuard), ApiBearerAuth());
}
