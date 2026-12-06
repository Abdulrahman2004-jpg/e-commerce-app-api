import type { Request } from 'express';
import type { UserDocument } from '../../DB/models/user.model';
import type { VerifiedTokenPayload } from '../authModule/authorization.service';
import type { TokenEnum } from '../enum/token.enum';

export type AuthenticatedRequest = Request & {
  user: UserDocument;
  payload: VerifiedTokenPayload;
};

export type TokenizedRequest = Request &
  Partial<Pick<AuthenticatedRequest, 'user' | 'payload'>> & {
    tokenType?: TokenEnum;
  };
