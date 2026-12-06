import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { role_key } from '../decorators/role.decorator';
import { AuthenticatedRequest } from '../types/authenticated-request';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      throw new UnauthorizedException('unsupported authorization context');
    }

    const roles =
      this.reflector.get<string[]>(role_key, context.getHandler()) ?? [];
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!roles.includes(req.user.role)) {
      throw new UnauthorizedException("you can't access this end point");
    }

    return true;
  }
}
