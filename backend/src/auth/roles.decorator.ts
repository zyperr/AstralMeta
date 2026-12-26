import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../users/user.constants.js';

export const ROLES = 'auth:roles';

export const Roles = (...roles: [UserRole, ...UserRole[]]) =>
  SetMetadata(ROLES, roles);
