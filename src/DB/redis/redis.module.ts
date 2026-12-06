import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import type { RedisClientConnection } from './redis.service';
import { RedisService } from './redis.service';

const logger = new Logger('RedisModule');

function isRedisClientConnection(
  value: unknown,
): value is RedisClientConnection {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const methods: (keyof RedisClientConnection)[] = [
    'on',
    'connect',
    'set',
    'exists',
    'get',
    'ttl',
    'expire',
    'del',
    'keys',
    'incr',
    'eval',
    'sAdd',
    'sRem',
    'sMembers',
    'sCard',
  ];

  return methods.every((method) => {
    const candidate = value as Record<keyof RedisClientConnection, unknown>;
    return typeof candidate[method] === 'function';
  });
}

@Global()
@Module({
  providers: [
    {
      provide: 'REDIS_CLIENT',
      useFactory: async (configService: ConfigService) => {
        const url = configService.get<string>('redis.url');
        if (!url) {
          throw new Error('Redis URL is missing');
        }

        const candidate: unknown = createClient({ url });
        if (!isRedisClientConnection(candidate)) {
          throw new Error('Redis client is missing required operations');
        }

        const redis = candidate;
        redis.on('error', (error) => {
          logger.error('Redis connection error', error.stack);
        });
        await redis.connect();
        logger.log('Redis connected successfully');
        return redis;
      },
      inject: [ConfigService],
    },
    RedisService,
  ],
  exports: ['REDIS_CLIENT', RedisService],
})
export class RedisModule {}
