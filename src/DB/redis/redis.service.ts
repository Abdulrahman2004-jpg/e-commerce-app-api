import { Types } from 'mongoose';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEnum } from 'src/common/utils/email/event.enum';

export interface RedisClientConnection {
  on(event: 'error', listener: (error: Error) => void): this;
  connect(): Promise<void>;
  set(
    key: string,
    value: string,
    options?: { EX: number },
  ): Promise<string | null>;
  exists(key: string): Promise<number>;
  get(key: string): Promise<string | null>;
  ttl(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<boolean>;
  del(key: string | string[]): Promise<number>;
  keys(pattern: string): Promise<string[]>;
  incr(key: string): Promise<number>;
  eval(
    script: string,
    options: { keys: string[]; arguments: string[] },
  ): Promise<unknown>;
  sAdd(key: string, member: string): Promise<number>;
  sRem(key: string, member: string): Promise<number>;
  sMembers(key: string): Promise<string[]>;
  sCard(key: string): Promise<number>;
}

const VERIFY_OTP_SCRIPT = `
local blockedExists = redis.call('EXISTS', KEYS[3])
if blockedExists == 1 then
    if redis.call('TTL', KEYS[3]) == -1 then
        return -3
    end
    return -1
end

local storedHash = redis.call('GET', KEYS[1])
if not storedHash then
    return -2
end
if storedHash ~= ARGV[1] then
    return -4
end
local otpTtl = redis.call('TTL', KEYS[1])
if otpTtl == -1 then
    return -3
end
if otpTtl <= 0 then
    return -2
end
if redis.call('GET', KEYS[4]) ~= '1' then
    return -5
end
local deliveredTtl = redis.call('TTL', KEYS[4])
if deliveredTtl == -1 then
    return -3
end
if deliveredTtl <= 0 then
    return -5
end

local attemptValue = redis.call('GET', KEYS[2])
local attemptTtl = redis.call('TTL', KEYS[2])
if not attemptValue or attemptTtl == -1 then
    return -3
end
if attemptTtl <= 0 then
    return -3
end

local attempts = tonumber(attemptValue)
local maxAttempts = tonumber(ARGV[3])
if not attempts or attempts < 0 or not maxAttempts then
    return -3
end

if attempts >= maxAttempts then
    redis.call('SET', KEYS[3], '1', 'EX', tonumber(ARGV[4]))
    redis.call('DEL', KEYS[1], KEYS[2], KEYS[4])
    return -1
end

if ARGV[2] == '1' then
    redis.call('DEL', KEYS[1], KEYS[2], KEYS[4])
    return 2
end

attempts = redis.call('INCR', KEYS[2])
if attempts >= maxAttempts then
    redis.call('SET', KEYS[3], '1', 'EX', tonumber(ARGV[4]))
    redis.call('DEL', KEYS[1], KEYS[2], KEYS[4])
    return 1
end

return 0
`;

const STORE_OTP_SCRIPT = `
if redis.call('EXISTS', KEYS[3]) == 1 then
    if redis.call('TTL', KEYS[3]) == -1 then
        return -3
    end
    return -1
end

if redis.call('EXISTS', KEYS[1]) == 1 then
    if redis.call('TTL', KEYS[1]) == -1 then
        return -3
    end
    return 0
end

local otpTtl = tonumber(ARGV[2])
local attemptTtl = tonumber(ARGV[3])
if not otpTtl or otpTtl <= 0 or not attemptTtl or attemptTtl <= 0 then
    return -2
end

redis.call('SET', KEYS[1], ARGV[1], 'EX', otpTtl)
redis.call('SET', KEYS[2], '0', 'EX', attemptTtl)
redis.call('SET', KEYS[4], 'pending', 'EX', otpTtl)
return 1
`;

@Injectable()
export class RedisService {
  private readonly logger = new Logger(RedisService.name);

  constructor(
    @Inject('REDIS_CLIENT') private readonly client: RedisClientConnection,
  ) {}

  handelEvent() {
    this.client.on('error', (error) => {
      this.logger.error('Redis connection error', error.stack);
    });
  }

  async connect() {
    await this.client.connect();
    this.logger.log('Redis connected successfully');
  }

  revokedToken_key = ({
    userId,
    jti,
  }: {
    userId: Types.ObjectId;
    jti: string;
  }) => {
    return `revokedToken::${userId.toString()}::${jti}`;
  };

  getUser_revokedKeys = ({ userId }: { userId: Types.ObjectId }) => {
    return `revokedToken::${userId.toString()}`;
  };

  profile_key = ({ userId }: { userId: Types.ObjectId }) => {
    return `profile::${userId.toString()}`;
  };

  otp_key = ({
    email,
    subject = EventEnum.confirmEmail,
  }: {
    email: string;
    subject?: string;
  }) => {
    return `otp::${email}::${subject}`;
  };

  max_tries_otp = ({ email }: { email: string }) => {
    return `${this.otp_key({ email })}::max_tries`;
  };

  blocked_otp = ({ email }: { email: string }) => {
    return `${this.otp_key({ email })}::blocked`;
  };

  set = async ({
    key,
    value,
    ttl,
  }: {
    key: string;
    value: string | object | number;
    ttl: number;
  }) => {
    try {
      const data = typeof value == 'string' ? value : JSON.stringify(value);
      if (data === undefined) {
        throw new TypeError('Redis value cannot be serialized');
      }
      return ttl
        ? await this.client.set(key, data, { EX: ttl })
        : await this.client.set(key, data);
    } catch (error) {
      this.logger.error(
        'Redis set operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };
  update = async ({
    key,
    value,
    ttl,
  }: {
    key: string;
    value: string;
    ttl: number;
  }) => {
    try {
      if (await this.client.exists(key)) return 0;
      return await this.set({ key, value, ttl });
    } catch (error) {
      this.logger.error(
        'Redis update operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };
  get = async (key: string): Promise<unknown> => {
    try {
      const value = await this.client.get(key);
      if (value === null) return null;
      try {
        return JSON.parse(value) as unknown;
      } catch {
        return value;
      }
    } catch (error) {
      this.logger.error(
        'Redis get operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };
  ttl = async (key: string) => {
    try {
      return await this.client.ttl(key);
    } catch (error) {
      this.logger.error(
        'Redis TTL operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };
  exists = async (key: string) => {
    try {
      return await this.client.exists(key);
    } catch (error) {
      this.logger.error(
        'Redis exists operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };
  expire = async ({ key, ttl }: { key: string; ttl: number }) => {
    try {
      return await this.client.expire(key, ttl);
    } catch (error) {
      this.logger.error(
        'Redis expire operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };
  del = async (key: string | string[]) => {
    try {
      if (Array.isArray(key) && !key.length) return 0;
      return await this.client.del(key);
    } catch (error) {
      this.logger.error(
        'Redis delete operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };

  keys = async (pattern: string) => {
    try {
      return await this.client.keys(`${pattern}*`);
    } catch (error) {
      this.logger.error(
        'Redis keys operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };

  incr = async (key: string) => {
    try {
      return await this.client.incr(key);
    } catch (error) {
      this.logger.error(
        'Redis increment operation failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  };

  async verifyOtpAttempt({
    otpKey,
    attemptKey,
    blockedKey,
    deliveredKey,
    otpHash,
    isValid,
    maxAttempts,
    blockTtlSeconds,
  }: {
    otpKey: string;
    attemptKey: string;
    blockedKey: string;
    deliveredKey: string;
    otpHash: string;
    isValid: boolean;
    maxAttempts: number;
    blockTtlSeconds: number;
  }): Promise<number | undefined> {
    try {
      const result = await this.client.eval(VERIFY_OTP_SCRIPT, {
        keys: [otpKey, attemptKey, blockedKey, deliveredKey],
        arguments: [
          otpHash,
          isValid ? '1' : '0',
          String(maxAttempts),
          String(blockTtlSeconds),
        ],
      });

      if (typeof result === 'number') {
        return result;
      }

      if (typeof result === 'string' && /^-?\d+$/.test(result)) {
        return Number(result);
      }

      return undefined;
    } catch (error) {
      this.logger.error(
        'Redis OTP verification operation failed',
        error instanceof Error ? error.stack : String(error),
      );
      return undefined;
    }
  }

  async storeOtp({
    otpKey,
    attemptKey,
    blockedKey,
    deliveredKey,
    otpHash,
    otpTtlSeconds,
    attemptTtlSeconds,
  }: {
    otpKey: string;
    attemptKey: string;
    blockedKey: string;
    deliveredKey: string;
    otpHash: string;
    otpTtlSeconds: number;
    attemptTtlSeconds: number;
  }): Promise<number | undefined> {
    try {
      const result = await this.client.eval(STORE_OTP_SCRIPT, {
        keys: [otpKey, attemptKey, blockedKey, deliveredKey],
        arguments: [otpHash, String(otpTtlSeconds), String(attemptTtlSeconds)],
      });

      if (typeof result === 'number') {
        return result;
      }

      if (typeof result === 'string' && /^-?\d+$/.test(result)) {
        return Number(result);
      }

      return undefined;
    } catch (error) {
      this.logger.error(
        'Redis OTP storage operation failed',
        error instanceof Error ? error.stack : String(error),
      );
      return undefined;
    }
  }

  // -------------FCM Caching----------------

  key(userId: Types.ObjectId) {
    return `user:FCM:${userId.toString()}`;
  }
  async addFCM(userId: Types.ObjectId, FCMToken: string) {
    return await this.client.sAdd(this.key(userId), FCMToken);
  }
  async removeFCM(userId: Types.ObjectId, FCMToken: string) {
    return await this.client.sRem(this.key(userId), FCMToken);
  }
  async getFCMs(userId: Types.ObjectId) {
    return await this.client.sMembers(this.key(userId));
  }
  async hasFCMs(userId: Types.ObjectId) {
    return await this.client.sCard(this.key(userId));
  }
  async removeFCMUser(userId: Types.ObjectId) {
    return await this.client.del(this.key(userId));
  }

  // -------------socketIo Caching----------------

  socketIoKey(userId: Types.ObjectId) {
    return `user:socketIo:${userId.toString()}`;
  }
  async addSocketIo(userId: Types.ObjectId, SocketIoId: string) {
    return await this.client.sAdd(this.socketIoKey(userId), SocketIoId);
  }
  async removeSocketIo(userId: Types.ObjectId, SocketIoId: string) {
    return await this.client.sRem(this.socketIoKey(userId), SocketIoId);
  }
  async getSocketIos(userId: Types.ObjectId) {
    return await this.client.sMembers(this.socketIoKey(userId));
  }
  async hasSocketIos(userId: Types.ObjectId) {
    return await this.client.sCard(this.socketIoKey(userId));
  }
  async removeSocketIoUser(userId: Types.ObjectId) {
    return await this.client.del(this.socketIoKey(userId));
  }
}
