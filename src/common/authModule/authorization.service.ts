import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Types } from 'mongoose';
import { TokenEnum } from '../enum/token.enum';
import UserRepository from 'src/DB/repositories/user.repository';
import { RedisService } from 'src/DB/redis/redis.service';

export type VerifiedTokenPayload = {
  sub: string;
  iat: number;
  exp: number;
  jti: string;
  authTime?: number;
};

function isVerifiedTokenPayload(
  payload: unknown,
): payload is VerifiedTokenPayload {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }

  const claims = payload as Record<string, unknown>;

  return (
    typeof claims.sub === 'string' &&
    Types.ObjectId.isValid(claims.sub) &&
    typeof claims.iat === 'number' &&
    Number.isSafeInteger(claims.iat) &&
    claims.iat > 0 &&
    typeof claims.exp === 'number' &&
    Number.isSafeInteger(claims.exp) &&
    claims.exp > Math.floor(Date.now() / 1000) &&
    typeof claims.jti === 'string' &&
    claims.jti.length > 0 &&
    (claims.authTime === undefined ||
      (typeof claims.authTime === 'number' &&
        Number.isSafeInteger(claims.authTime) &&
        claims.authTime > 0))
  );
}

@Injectable()
export class AuthorizationService {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly userRepo: UserRepository,
    private readonly redisService: RedisService,
  ) {}

  getSignature({ prefix }: { prefix: string }) {
    let secret_access_token: string | undefined;
    let secret_refresh_token: string | undefined;

    if (prefix == this.configService.get<string>('jwt.user.prefix')) {
      secret_access_token = this.configService.get<string>(
        'jwt.user.accessSecret',
      );
      secret_refresh_token = this.configService.get<string>(
        'jwt.user.refreshSecret',
      );
    } else if (prefix == this.configService.get<string>('jwt.admin.prefix')) {
      secret_access_token = this.configService.get<string>(
        'jwt.admin.accessSecret',
      );
      secret_refresh_token = this.configService.get<string>(
        'jwt.admin.refreshSecret',
      );
    } else {
      throw new UnauthorizedException('invalid signature');
    }

    if (!secret_access_token || !secret_refresh_token) {
      throw new ServiceUnavailableException(
        'authentication configuration is unavailable',
      );
    }
    return { secret_access_token, secret_refresh_token };
  }

  async verifyToken({
    authorization,
    tokenType,
  }: {
    authorization: string;
    tokenType: TokenEnum;
  }) {
    if (!authorization) {
      throw new UnauthorizedException('invalid token');
    }

    const [prefix, token, ...extraParts] = authorization.split(' ');

    if (!prefix || !token || extraParts.length > 0) {
      throw new UnauthorizedException('token not exist');
    }

    if (
      tokenType !== TokenEnum.access_token &&
      tokenType !== TokenEnum.refresh_token
    ) {
      throw new UnauthorizedException('invalid token type');
    }

    const { secret_access_token, secret_refresh_token } = this.getSignature({
      prefix,
    });
    const secret =
      tokenType == TokenEnum.access_token
        ? secret_access_token
        : secret_refresh_token;

    let decodedPayload: unknown;
    try {
      decodedPayload = this.jwtService.verify<Record<string, unknown>>(token, {
        secret,
      });
    } catch {
      throw new UnauthorizedException('invalid or expired token');
    }

    if (!isVerifiedTokenPayload(decodedPayload)) {
      throw new UnauthorizedException('invalid token payload');
    }

    const payload = decodedPayload;

    const user = await this.userRepo.findById({
      id: new Types.ObjectId(payload.sub),
    });

    if (!user) {
      throw new UnauthorizedException('user not found');
    }

    const credentialChangeTime = user.changeCredentialTime?.getTime();
    const tokenAuthTime =
      payload.authTime !== undefined && Number.isSafeInteger(payload.authTime)
        ? payload.authTime
        : payload.iat * 1000;

    if (
      credentialChangeTime !== undefined &&
      tokenAuthTime <= credentialChangeTime
    ) {
      throw new UnauthorizedException('expired token');
    }

    const isRevoked = await this.redisService.exists(
      this.redisService.revokedToken_key({
        userId: user._id,
        jti: payload.jti,
      }),
    );

    if (typeof isRevoked !== 'number') {
      throw new ServiceUnavailableException('session service unavailable');
    }

    if (isRevoked > 0) {
      throw new UnauthorizedException('revoked token');
    }

    return { payload, user };
  }
}
