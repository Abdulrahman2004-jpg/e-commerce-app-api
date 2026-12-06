import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthorizationService } from '../authModule/authorization.service';
import { Reflector } from '@nestjs/core';
import { tokenType_key } from '../decorators/token_type.decorator';
import { AuthenticatedRequest } from '../types/authenticated-request';
import { TokenEnum } from '../enum/token.enum';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    private readonly authorizationService: AuthorizationService,
    private reflector: Reflector,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const tokenType = this.reflector.get<TokenEnum>(
      tokenType_key,
      context.getHandler(),
    );

    if (context.getType() !== 'http') {
      throw new UnauthorizedException('unsupported authentication context');
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = req.headers.authorization;
    const { user, payload } = await this.authorizationService.verifyToken({
      authorization: typeof authorization === 'string' ? authorization : '',
      tokenType,
    });

    req.user = user;
    req.payload = payload;

    return true;
  }
}
