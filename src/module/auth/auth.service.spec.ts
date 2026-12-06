import {
  BadRequestException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { signUpDTO } from './dto/signUp.dto';
import { RoleEnum } from '../../common/enum/user.enum';
import { EventEnum } from '../../common/utils/email/event.enum';
import { emailTemplate } from '../../common/utils/email/email.template';
import { EncryptionService } from '../../common/utils/security/encrypt.security';
import { HashingService } from '../../common/utils/security/hash.security';
import { EmailService } from '../../common/utils/email/email.service';
import type { Options as MailOptions } from 'nodemailer/lib/mailer';
import UserRepository from '../../DB/repositories/user.repository';
import { RedisService } from '../../DB/redis/redis.service';
import type { UserDocument } from '../../DB/models/user.model';
import type { VerifiedTokenPayload } from '../../common/authModule/authorization.service';

function createHarness() {
  const user = {
    _id: new Types.ObjectId(),
    userName: 'Shopper',
    email: 'shopper@example.com',
    phone: 'encrypted-phone',
    password: 'stored-password-hash',
    role: RoleEnum.user,
    confirmed: false,
    toObject: () => ({
      userName: 'Shopper',
      email: 'shopper@example.com',
      phone: 'encrypted-phone',
      password: 'stored-password-hash',
    }),
  } as unknown as UserDocument;

  const findUser = jest.fn(() => Promise.resolve(null));
  const createUser = jest.fn(() => Promise.resolve(user));
  const findOneAndUpdate = jest.fn(() => Promise.resolve(null));
  const userRepository = {
    findOne: findUser,
    create: createUser,
    findOneAndUpdate,
  } as unknown as UserRepository;

  let otpValue = '';
  const hash = jest.fn(({ plainText }: { plainText: string }) => {
    otpValue = plainText;
    return `hash:${plainText}`;
  });
  const compare = jest.fn(() => false);
  const hashingService = {
    Hash: hash,
    Compare: compare,
  } as unknown as HashingService;

  const sendEmail = jest.fn((options: MailOptions) =>
    Promise.resolve(options.to !== undefined),
  );
  const emailService = {
    sendEmail,
  } as unknown as EmailService;

  const getTtl = jest.fn(() => Promise.resolve(-2));
  const storeOtp = jest.fn((): Promise<number | undefined> =>
    Promise.resolve(1),
  );
  const setValue = jest.fn(() => Promise.resolve('OK'));
  const getValue = jest.fn((): Promise<unknown> => Promise.resolve(null));
  const verifyOtpAttempt = jest.fn((): Promise<number | undefined> =>
    Promise.resolve(0),
  );
  const checkRevocation = jest.fn((): Promise<number | undefined> =>
    Promise.resolve(0),
  );
  const deleteKeys = jest.fn(() => Promise.resolve(1));
  const redisService = {
    ttl: getTtl,
    storeOtp,
    set: setValue,
    get: getValue,
    verifyOtpAttempt,
    exists: checkRevocation,
    otp_key: ({
      email,
      subject = EventEnum.confirmEmail,
    }: {
      email: string;
      subject?: EventEnum;
    }) => `otp::${email}::${subject}`,
    revokedToken_key: ({
      userId,
      jti,
    }: {
      userId: Types.ObjectId;
      jti: string;
    }) => `revokedToken::${userId.toString()}::${jti}`,
    del: deleteKeys,
  } as unknown as RedisService;

  const signToken = jest.fn(() => Promise.resolve('signed-token'));
  const jwtService = {
    signAsync: signToken,
  } as unknown as JwtService;
  const configService = {
    get: jest.fn(() => 'test-only-secret'),
  } as unknown as ConfigService;
  const encryptionService = {
    encrypt: jest.fn(() => 'encrypted-phone'),
  } as unknown as EncryptionService;

  return {
    service: new AuthService(
      userRepository,
      encryptionService,
      emailService,
      hashingService,
      jwtService,
      configService,
      redisService,
    ),
    user,
    userRepository,
    createUser,
    hash,
    compare,
    sendEmail,
    storeOtp,
    getValue,
    verifyOtpAttempt,
    checkRevocation,
    signToken,
    otpValue: () => otpValue,
  };
}

function createSignUpData(): signUpDTO {
  return Object.assign(new signUpDTO(), {
    userName: 'Shopper',
    email: 'SHOPPER@example.com',
    phone: '+15555550123',
    gender: 'male',
    password: 'StrongPass123!',
    cPassword: 'StrongPass123!',
  });
}

describe('AuthService', () => {
  it('forces the user role and emails the same locally generated OTP it stores', async () => {
    const { service, createUser, sendEmail, storeOtp, hash, otpValue } =
      createHarness();

    const result: unknown = await service.signUp(createSignUpData());

    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ role: RoleEnum.user }),
    );
    expect(result).not.toHaveProperty('password');
    expect(result).toHaveProperty('phone', 'encrypted-phone');
    expect(otpValue()).toMatch(/^\d{6}$/);
    expect(storeOtp).toHaveBeenCalledWith(
      expect.objectContaining({ otpHash: `hash:${otpValue()}` }),
    );
    expect(hash).toHaveBeenCalled();
    const sentEmail = sendEmail.mock.calls[0]?.[0];
    expect(sentEmail?.html).toBe(emailTemplate(Number(otpValue())));
  });

  it('fails closed and does not send an OTP when Redis storage fails', async () => {
    const { service, sendEmail, storeOtp } = createHarness();
    storeOtp.mockResolvedValue(undefined);

    await expect(service.signUp(createSignUpData())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('rejects a lockout result from Redis after the third invalid attempt', async () => {
    const { service, compare, getValue, verifyOtpAttempt } = createHarness();
    getValue.mockResolvedValue('stored-otp-hash');
    verifyOtpAttempt.mockResolvedValue(1);

    await expect(
      service.confirmEmail({
        email: 'shopper@example.com',
        code: 123456,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(compare).toHaveBeenCalled();
    expect(verifyOtpAttempt).toHaveBeenCalledWith(
      expect.objectContaining({
        maxAttempts: 3,
        blockTtlSeconds: 15 * 60,
        isValid: false,
      }),
    );
  });

  it('fails closed when Redis is unavailable during OTP verification', async () => {
    const { service, getValue, verifyOtpAttempt } = createHarness();
    getValue.mockResolvedValue(undefined);

    await expect(
      service.confirmEmail({
        email: 'shopper@example.com',
        code: 123456,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(verifyOtpAttempt).not.toHaveBeenCalled();
  });

  it('rejects a revoked refresh token before issuing an access token', async () => {
    const { service, user, signToken, checkRevocation } = createHarness();
    checkRevocation.mockResolvedValue(1);
    const now = Math.floor(Date.now() / 1000);
    const payload: VerifiedTokenPayload = {
      sub: user._id.toString(),
      iat: now - 60,
      exp: now + 3600,
      jti: 'session-id',
      authTime: Date.now(),
    };

    await expect(service.refreshToken(user, payload)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(signToken).not.toHaveBeenCalled();
  });
});
