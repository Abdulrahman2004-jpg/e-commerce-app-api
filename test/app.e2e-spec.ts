import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, Module } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { ConfigModule } from '@nestjs/config';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import configurations from '../src/config/configurations';
import { SecurityModule } from '../src/common/utils/security/security.module';
import { EncryptionService } from '../src/common/utils/security/encrypt.security';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: true,
      load: [configurations],
    }),
    SecurityModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
class TestAppModule {}

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [TestAppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('uses the test-only encryption configuration', () => {
    const encryptionService = app.get(EncryptionService);
    const encrypted = encryptionService.encrypt('test-value');

    expect(encryptionService.decrypt(encrypted)).toBe('test-value');
  });
});
