import { Module } from '@nestjs/common';
import { CategoryService } from './category.service';
import { CategoryController } from './category.controller';
import CategoryRepository from 'src/DB/repositories/category.repository';
import { CategoryModel } from 'src/DB/models/category.model';
import { BrandModel } from 'src/DB/models/brand.model';
import { UserModel } from 'src/DB/models/user.model';
import { BrandRepository } from 'src/DB/repositories/brand.repository';
import UserRepository from 'src/DB/repositories/user.repository';
import { S3Service } from 'src/common/services/s3.service';
import { AuthorizationModule } from 'src/common/authModule/authorization.module';

@Module({
  imports: [CategoryModel, BrandModel, UserModel, AuthorizationModule],
  controllers: [CategoryController],
  providers: [
    CategoryService,
    CategoryRepository,
    BrandRepository,
    UserRepository,
    S3Service,
  ],
})
export class CategoryModule {}
