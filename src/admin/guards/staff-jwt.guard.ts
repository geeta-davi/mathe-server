import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Authenticates a request with the `staff-jwt` strategy (separate from user-jwt). */
@Injectable()
export class StaffJwtGuard extends AuthGuard('staff-jwt') {}
