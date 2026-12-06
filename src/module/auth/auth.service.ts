import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomInt, randomUUID } from 'crypto';

import UserRepository from '../../DB/repositories/user.repository';
import { UserDocument } from '../../DB/models/user.model';
import { RedisService } from '../../DB/redis/redis.service';
import { EncryptionService } from 'src/common/utils/security/encrypt.security';
import { HashingService } from 'src/common/utils/security/hash.security';
import { EmailService } from 'src/common/utils/email/email.service';
import { emailTemplate } from 'src/common/utils/email/email.template';
import { EventEnum } from 'src/common/utils/email/event.enum';
import { RoleEnum } from 'src/common/enum/user.enum';
import type { VerifiedTokenPayload } from 'src/common/authModule/authorization.service';

import { signUpDTO } from './dto/signUp.dto';
import { signInDTO } from './dto/signIn.dto';
import { updatePasswordDTO } from './dto/updatePassword.dto';
import { forgotPasswordDTO } from './dto/forgotPassword.dto';
import { ConfirmEmailDTO } from './dto/confirmEmail.dto';
import { resendEmailDTO } from './dto/resendEmail.dto';
import { resetPasswordDTO } from './dto/resetPassword.dto';

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly otpTtlSeconds = 5 * 60;
  private readonly otpAttemptTtlSeconds = 15 * 60;
  private readonly otpBlockTtlSeconds = 15 * 60;
  private readonly maxOtpAttempts = 3;

  constructor(
    private readonly userRepo: UserRepository,
    private readonly encryptionService: EncryptionService,
    private readonly emailService: EmailService,
    private readonly hashingService: HashingService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  async signUp(data: signUpDTO) {
    const normalizedEmail = data.email.trim().toLowerCase();

    if (data.password !== data.cPassword) {
      throw new BadRequestException('password and cPassword must be matched');
    }

    const existingUser = await this.userRepo.findOne({
      filter: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new ConflictException('this email already exist');
    }

    let user: UserDocument;

    try {
      user = await this.userRepo.create({
        userName: data.userName,
        email: normalizedEmail,
        phone: this.encryptionService.encrypt(data.phone),
        gender: data.gender,
        password: data.password,
        role: RoleEnum.user,
        confirmed: false,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('this email already exist');
      }

      throw error;
    }

    await this.issueOtp({
      email: normalizedEmail,
      subject: EventEnum.confirmEmail,
      emailSubject: 'Welcome to Ecommerce App - verify your account',
    });

    return this.toSafeUser(user);
  }

  async signIn(data: signInDTO) {
    const normalizedEmail = data.email.trim().toLowerCase();

    const user = await this.userRepo.findOne({
      filter: {
        email: normalizedEmail,
        confirmed: true,
      },
    });

    if (
      !user ||
      !this.hashingService.Compare({
        plainText: data.password,
        cipherText: user.password,
      })
    ) {
      throw new BadRequestException('email or password are wrong');
    }

    const jti = randomUUID();
    const authTime = this.authTimeFor(user);
    const payload = {
      sub: user._id,
      username: user.userName,
      authTime,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.getRoleSecret(user.role, 'accessSecret'),
      jwtid: jti,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.getRoleSecret(user.role, 'refreshSecret'),
      jwtid: jti,
    });

    return { accessToken, refreshToken };
  }

  async refreshToken(user: UserDocument, payload: VerifiedTokenPayload) {
    if (
      typeof payload.jti !== 'string' ||
      payload.jti.length === 0 ||
      !Number.isSafeInteger(payload.iat) ||
      (payload.iat ?? 0) <= 0 ||
      !Number.isSafeInteger(payload.exp) ||
      (payload.exp ?? 0) <= Math.floor(Date.now() / 1000) ||
      typeof payload.sub !== 'string' ||
      payload.sub !== user._id.toString()
    ) {
      throw new UnauthorizedException('invalid refresh token');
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
      throw new UnauthorizedException('expired refresh token');
    }

    const revoked = await this.redisService.exists(
      this.redisService.revokedToken_key({
        userId: user._id,
        jti: payload.jti,
      }),
    );

    if (typeof revoked !== 'number') {
      throw new ServiceUnavailableException('session service unavailable');
    }

    if (revoked > 0) {
      throw new UnauthorizedException('revoked refresh token');
    }

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user._id,
        username: user.userName,
        authTime: this.authTimeFor(user),
      },
      {
        secret: this.getRoleSecret(user.role, 'accessSecret'),
        jwtid: payload.jti,
      },
    );

    return { accessToken };
  }

  async logOut(
    user: UserDocument,
    payload: VerifiedTokenPayload,
    flag?: string,
  ) {
    if (flag === 'all') {
      user.changeCredentialTime = new Date();
      await user.save();

      const revokedKeys = await this.redisService.keys(
        this.redisService.getUser_revokedKeys({
          userId: user._id,
        }),
      );

      if (revokedKeys === undefined) {
        throw new ServiceUnavailableException('session service unavailable');
      }

      const deleted = await this.redisService.del(revokedKeys);

      if (deleted === undefined) {
        throw new ServiceUnavailableException('session service unavailable');
      }

      return;
    }

    if (
      typeof payload.jti !== 'string' ||
      payload.jti.length === 0 ||
      !Number.isSafeInteger(payload.exp)
    ) {
      throw new BadRequestException('invalid refresh token');
    }

    const ttl = payload.exp - Math.floor(Date.now() / 1000);

    if (ttl > 0) {
      const result = await this.redisService.set({
        key: this.redisService.revokedToken_key({
          userId: user._id,
          jti: payload.jti,
        }),
        value: payload.jti,
        ttl,
      });

      if (result !== 'OK') {
        throw new ServiceUnavailableException('session service unavailable');
      }
    }
  }

  async confirmEmail(data: ConfirmEmailDTO) {
    const normalizedEmail = data.email.trim().toLowerCase();

    await this.verifyOtp({
      email: normalizedEmail,
      subject: EventEnum.confirmEmail,
      code: data.code,
    });

    const user = await this.userRepo.findOneAndUpdate({
      filter: {
        email: normalizedEmail,
        confirmed: { $ne: true },
      },
      updateData: { confirmed: true },
    });

    if (!user) {
      throw new BadRequestException('user not exist');
    }

    return this.toSafeUser(user);
  }

  async resendEmail(data: resendEmailDTO) {
    const normalizedEmail = data.email.trim().toLowerCase();

    const user = await this.userRepo.findOne({
      filter: {
        email: normalizedEmail,
        confirmed: { $ne: true },
      },
    });

    if (!user) {
      throw new BadRequestException('user not exist or already confirmed');
    }

    await this.issueOtp({
      email: normalizedEmail,
      subject: EventEnum.confirmEmail,
      emailSubject: 'Verify your Ecommerce App account',
    });
  }

  async updatePassword(user: UserDocument, data: updatePasswordDTO) {
    if (
      !this.hashingService.Compare({
        plainText: data.password,
        cipherText: user.password,
      })
    ) {
      throw new BadRequestException('Invalid password');
    }

    user.password = data.newPassword;
    user.changeCredentialTime = new Date();
    await user.save();

    return this.toSafeUser(user);
  }

  async forgotPassword(data: forgotPasswordDTO) {
    const normalizedEmail = data.email.trim().toLowerCase();
    const response = {
      message: 'If the account exists, a password reset email will be sent',
    };

    try {
      const user = await this.userRepo.findOne({
        filter: { email: normalizedEmail },
      });

      if (user) {
        await this.issueOtp({
          email: normalizedEmail,
          subject: EventEnum.forgotPassword,
          emailSubject: 'Reset your Ecommerce App password',
        });
      }
    } catch (error) {
      this.logger.error(
        'Password reset request could not be completed',
        error instanceof Error ? error.stack : String(error),
      );
    }

    return response;
  }

  async resetPassword(data: resetPasswordDTO) {
    const normalizedEmail = data.email.trim().toLowerCase();

    await this.verifyOtp({
      email: normalizedEmail,
      subject: EventEnum.forgotPassword,
      code: data.code,
    });

    const user = await this.userRepo.findOne({
      filter: { email: normalizedEmail },
    });

    if (!user) {
      throw new BadRequestException('user not exist');
    }

    user.password = data.password;
    user.changeCredentialTime = new Date();
    await user.save();

    return this.toSafeUser(user);
  }

  private authTimeFor(user: UserDocument): number {
    const now = Date.now();
    const credentialChangeTime = user.changeCredentialTime?.getTime();

    return credentialChangeTime === undefined
      ? now
      : Math.max(now, credentialChangeTime + 1);
  }

  private generateOtp(): number {
    return randomInt(100000, 1000000);
  }

  private getRoleSecret(
    role: string,
    secretName: 'accessSecret' | 'refreshSecret',
  ): string {
    let secret: string | undefined;

    if (role === 'user') {
      secret = this.configService.get<string>(`jwt.user.${secretName}`);
    } else if (role === 'admin') {
      secret = this.configService.get<string>(`jwt.admin.${secretName}`);
    } else {
      throw new UnauthorizedException('invalid user role');
    }

    if (!secret) {
      throw new ServiceUnavailableException(
        'authentication configuration is unavailable',
      );
    }

    return secret;
  }

  private otpKey(email: string, subject: EventEnum): string {
    return this.redisService.otp_key({ email, subject });
  }

  private otpAttemptKey(email: string, subject: EventEnum): string {
    return `${this.otpKey(email, subject)}::max_tries`;
  }

  private otpBlockedKey(email: string, subject: EventEnum): string {
    return `${this.otpKey(email, subject)}::blocked`;
  }

  private otpDeliveredKey(email: string, subject: EventEnum): string {
    return `${this.otpKey(email, subject)}::delivered`;
  }

  private async assertOtpCanBeIssued(
    email: string,
    subject: EventEnum,
  ): Promise<void> {
    const blockedTtl = await this.redisService.ttl(
      this.otpBlockedKey(email, subject),
    );

    if (typeof blockedTtl !== 'number') {
      throw new ServiceUnavailableException('otp service unavailable');
    }

    if (blockedTtl > 0 || blockedTtl === 0) {
      throw new BadRequestException(
        'too many invalid attempts, try again later',
      );
    }

    if (blockedTtl === -1) {
      throw new ServiceUnavailableException('otp service state is invalid');
    }

    const otpTtl = await this.redisService.ttl(this.otpKey(email, subject));

    if (typeof otpTtl !== 'number') {
      throw new ServiceUnavailableException('otp service unavailable');
    }

    if (otpTtl > 0 || otpTtl === 0) {
      throw new BadRequestException(
        'an OTP was recently sent; please try again later',
      );
    }

    if (otpTtl === -1) {
      throw new ServiceUnavailableException('otp service state is invalid');
    }
  }

  private async issueOtp({
    email,
    subject,
    emailSubject,
  }: {
    email: string;
    subject: EventEnum;
    emailSubject: string;
  }): Promise<void> {
    await this.assertOtpCanBeIssued(email, subject);

    const otp = this.generateOtp();
    await this.storeOtp({ email, subject, otp });

    try {
      const emailSent = await this.emailService.sendEmail({
        to: email,
        subject: emailSubject,
        html: emailTemplate(otp),
      });

      if (!emailSent) {
        throw new BadRequestException('failed to send OTP email');
      }

      const deliveryResult = await this.redisService.set({
        key: this.otpDeliveredKey(email, subject),
        value: 1,
        ttl: this.otpTtlSeconds,
      });

      if (deliveryResult !== 'OK') {
        throw new ServiceUnavailableException('otp service unavailable');
      }
    } catch (error) {
      await this.clearOtp(email, subject);
      throw error;
    }
  }

  private async storeOtp({
    email,
    subject,
    otp,
  }: {
    email: string;
    subject: EventEnum;
    otp: number;
  }): Promise<void> {
    const result = await this.redisService.storeOtp({
      otpKey: this.otpKey(email, subject),
      attemptKey: this.otpAttemptKey(email, subject),
      blockedKey: this.otpBlockedKey(email, subject),
      deliveredKey: this.otpDeliveredKey(email, subject),
      otpHash: this.hashingService.Hash({
        plainText: String(otp),
        saltRounds: 12,
      }),
      otpTtlSeconds: this.otpTtlSeconds,
      attemptTtlSeconds: this.otpAttemptTtlSeconds,
    });

    if (result === undefined) {
      throw new ServiceUnavailableException('otp service unavailable');
    }

    if (result === -1) {
      throw new BadRequestException(
        'too many invalid attempts, try again later',
      );
    }

    if (result === 0) {
      throw new BadRequestException(
        'an OTP was recently sent; please try again later',
      );
    }

    if (result !== 1) {
      throw new ServiceUnavailableException('otp service state is invalid');
    }
  }

  private async verifyOtp({
    email,
    subject,
    code,
  }: {
    email: string;
    subject: EventEnum;
    code: number;
  }): Promise<void> {
    const otpValue = await this.redisService.get(this.otpKey(email, subject));

    if (otpValue === undefined) {
      throw new ServiceUnavailableException('otp service unavailable');
    }

    if (otpValue === null) {
      throw new BadRequestException('otp expired');
    }

    if (typeof otpValue !== 'string') {
      throw new ServiceUnavailableException('otp service state is invalid');
    }

    const isValid = this.hashingService.Compare({
      plainText: String(code),
      cipherText: otpValue,
    });

    const result = await this.redisService.verifyOtpAttempt({
      otpKey: this.otpKey(email, subject),
      attemptKey: this.otpAttemptKey(email, subject),
      blockedKey: this.otpBlockedKey(email, subject),
      deliveredKey: this.otpDeliveredKey(email, subject),
      otpHash: otpValue,
      isValid,
      maxAttempts: this.maxOtpAttempts,
      blockTtlSeconds: this.otpBlockTtlSeconds,
    });

    if (result === undefined) {
      throw new ServiceUnavailableException('otp service unavailable');
    }

    if (result === 2) {
      return;
    }

    if (result === 0) {
      throw new BadRequestException('invalid otp');
    }

    if (result === 1 || result === -1) {
      throw new BadRequestException(
        'too many invalid attempts, try again later',
      );
    }

    if (result === -2 || result === -4 || result === -5) {
      throw new BadRequestException('otp expired or changed');
    }

    throw new ServiceUnavailableException('otp service state is invalid');
  }

  private async clearOtp(email: string, subject: EventEnum): Promise<void> {
    const deleted = await this.redisService.del([
      this.otpKey(email, subject),
      this.otpAttemptKey(email, subject),
      this.otpDeliveredKey(email, subject),
    ]);

    if (deleted === undefined) {
      throw new ServiceUnavailableException('otp service unavailable');
    }
  }

  private toSafeUser(user: UserDocument) {
    const safeUser = user.toObject();
    delete (safeUser as { password?: string }).password;
    return safeUser;
  }
}
