import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserDocument } from 'src/DB/models/user.model';

export const GetUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user: UserDocument }>();
    return request.user;
  },
);
