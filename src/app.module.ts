import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import configurations from './config/configurations';
import { DBModule } from './DB/db.module';
import { RedisModule } from './DB/redis/redis.module';

import { SecurityModule } from './common/utils/security/security.module';
import { AuthorizationModule } from './common/authModule/authorization.module';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { UserModule } from './module/user/user.module';
import { AuthModule } from './module/auth/auth.module';
import { BrandModule } from './module/brand/brand.module';
import { CategoryModule } from './module/category/category.module';
import { SubCategoryModule } from './module/sub_category/subCategory.module';
import { ProductModule } from './module/product/product.module';
import { CartModule } from './module/cart/cart.module';
import { CouponModule } from './module/coupon/coupon.module';
import { OrderModule } from './module/order/order.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: ['.env.development'],
      load: [configurations],
      isGlobal: true,
    }),
    DBModule,
    RedisModule,
    SecurityModule,
    AuthorizationModule,
    UserModule,
    AuthModule,
    BrandModule,
    CategoryModule,
    SubCategoryModule,
    ProductModule,
    CartModule,
    CouponModule,
    OrderModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
