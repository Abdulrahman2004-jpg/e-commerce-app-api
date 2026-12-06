import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Types } from 'mongoose';
import { AuthorizationService } from './authorization.service';
import { TokenEnum } from '../enum/token.enum';
import UserRepository from '../../DB/repositories/user.repository';
import { RedisService } from '../../DB/redis/redis.service';
import type { UserDocument } from '../../DB/models/user.model';

function createHarness({
  revoked = 0,
  changeCredentialTime,
}: {
  revoked?: number | undefined;
  changeCredentialTime?: Date;
} = {}) {
  const user = {
    _id: new Types.ObjectId(),
    changeCredentialTime,
  } as unknown as UserDocument;
  const findUser = jest.fn(() => Promise.resolve(user));
  const userRepository = {
    findById: findUser,
  } as unknown as UserRepository;
  const checkRevocation = jest.fn((): Promise<number | undefined> =>
    Promise.resolve(revoked),
  );
  const redisService = {
    exists: checkRevocation,
    revokedToken_key: jest.fn(() => 'revoked-token-key'),
  } as unknown as RedisService;
  const configValues: Record<string, string> = {
    'jwt.user.prefix': 'User',
    'jwt.user.accessSecret': 'test-access-secret',
    'jwt.user.refreshSecret': 'test-refresh-secret',
    'jwt.admin.prefix': 'Admin',
    'jwt.admin.accessSecret': 'test-admin-access-secret',
    'jwt.admin.refreshSecret': 'test-admin-refresh-secret',
  };
  const configService = {
    get: (key: string) => configValues[key],
  } as unknown as ConfigService;
  const jwtService = new JwtService();

  return {
    service: new AuthorizationService(
      configService,
      jwtService,
      userRepository,
      redisService,
    ),
    jwtService,
    checkRevocation,
    user,
  };
}

describe('AuthorizationService', () => {
  function createAccessToken(jwtService: JwtService, userId: string) {
    return jwtService.signAsync(
      { sub: userId },
      {
        secret: 'test-access-secret',
        jwtid: 'session-id',
        expiresIn: '1h',
      },
    );
  }

  it('rejects a validly signed token that Redis marks as revoked', async () => {
    const { service, jwtService, user } = createHarness({ revoked: 1 });
    const token = await createAccessToken(jwtService, user._id.toString());

    await expect(
      service.verifyToken({
        authorization: `User ${token}`,
        tokenType: TokenEnum.access_token,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('fails closed when the Redis revocation check is unavailable', async () => {
    const { service, jwtService, user, checkRevocation } = createHarness();
    checkRevocation.mockResolvedValue(undefined);
    const token = await createAccessToken(jwtService, user._id.toString());

    await expect(
      service.verifyToken({
        authorization: `User ${token}`,
        tokenType: TokenEnum.access_token,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects tokens issued before a credential change', async () => {
    const { service, jwtService, user } = createHarness({
      changeCredentialTime: new Date(Date.now() + 60_000),
    });
    const token = await createAccessToken(jwtService, user._id.toString());

    await expect(
      service.verifyToken({
        authorization: `User ${token}`,
        tokenType: TokenEnum.access_token,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects tokens with an invalid signature', async () => {
    const { service } = createHarness();

    await expect(
      service.verifyToken({
        authorization: 'User invalid-token',
        tokenType: TokenEnum.access_token,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
