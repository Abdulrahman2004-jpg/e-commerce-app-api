import { Module } from '@nestjs/common';
import { SubCategoryService } from './subCategory.service';
import CategoryRepository from 'src/DB/repositories/category.repository';
import { CategoryModel } from 'src/DB/models/category.model';
import { UserModel } from 'src/DB/models/user.model';
import UserRepository from 'src/DB/repositories/user.repository';
import { S3Service } from 'src/common/services/s3.service';
import { AuthorizationModule } from 'src/common/authModule/authorization.module';
import { SubCategoryController } from './subCategory.controller';
import { SubCategoryModel } from 'src/DB/models/subCategory.model';
import SubCategoryRepository from 'src/DB/repositories/subCategory.repository';

@Module({
  imports: [CategoryModel, SubCategoryModel, UserModel, AuthorizationModule],
  controllers: [SubCategoryController],
  providers: [
    SubCategoryService,
    CategoryRepository,
    SubCategoryRepository,
    UserRepository,
    S3Service,
  ],
})
export class SubCategoryModule {}
