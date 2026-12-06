import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { NextFunction, Response } from 'express';
import { TokenEnum } from '../enum/token.enum';
import { AuthorizationService } from '../authModule/authorization.service';
import { TokenizedRequest } from '../types/authenticated-request';

export function TokenTypeMid(tokenType: TokenEnum) {
  return (req: TokenizedRequest, _res: Response, next: NextFunction) => {
    req.tokenType = tokenType;
    next();
  };
}

@Injectable()
export class AuthenticationMiddleware implements NestMiddleware {
  constructor(private readonly authorizationService: AuthorizationService) {}
  async use(req: TokenizedRequest, res: Response, next: NextFunction) {
    void res;
    const tokenType = req.tokenType;
    if (!tokenType) {
      throw new UnauthorizedException('invalid token type');
    }

    const { user } = await this.authorizationService.verifyToken({
      authorization:
        typeof req.headers.authorization === 'string'
          ? req.headers.authorization
          : '',
      tokenType,
    });

    req.user = user;

    next();
  }
}
