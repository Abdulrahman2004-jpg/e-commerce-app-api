import { Module } from '@nestjs/common';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';
import { ProductModel } from 'src/DB/models/product.model';
import { CategoryModel } from 'src/DB/models/category.model';
import { SubCategoryModel } from 'src/DB/models/subCategory.model';
import ProductRepository from 'src/DB/repositories/product.repository';
import CategoryRepository from 'src/DB/repositories/category.repository';
import UserRepository from 'src/DB/repositories/user.repository';
import { S3Service } from 'src/common/services/s3.service';
import SubCategoryRepository from 'src/DB/repositories/subCategory.repository';
import { UserModel } from 'src/DB/models/user.model';
import { AuthorizationModule } from 'src/common/authModule/authorization.module';

@Module({
  imports: [
    ProductModel,
    CategoryModel,
    SubCategoryModel,
    UserModel,
    AuthorizationModule,
  ],
  controllers: [ProductController],
  providers: [
    ProductService,
    ProductRepository,
    CategoryRepository,
    SubCategoryRepository,
    UserRepository,
    S3Service,
  ],
})
export class ProductModule {}
