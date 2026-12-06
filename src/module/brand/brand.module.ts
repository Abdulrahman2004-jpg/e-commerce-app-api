import { Module } from '@nestjs/common';

import { BrandService } from './brand.service';
import { BrandController } from './brand.controller';

import { BrandRepository } from '../../DB/repositories/brand.repository';
import UserRepository from '../../DB/repositories/user.repository';

import { BrandModel } from '../../DB/models/brand.model';
import { UserModel } from '../../DB/models/user.model';

import { AuthorizationModule } from '../../common/authModule/authorization.module';
import { S3Service } from '../../common/services/s3.service';

@Module({
  imports: [BrandModel, UserModel, AuthorizationModule],
  controllers: [BrandController],
  providers: [BrandService, BrandRepository, UserRepository, S3Service],
})
export class BrandModule {}
