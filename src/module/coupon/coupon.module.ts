import { Module } from '@nestjs/common';
import { CouponController } from './coupon.controller';
import { CouponService } from './coupon.service';
import { CouponModel } from 'src/DB/models/coupon.model';
import CouponRepository from 'src/DB/repositories/coupon.repository';
import { AuthorizationModule } from 'src/common/authModule/authorization.module';

@Module({
  imports: [CouponModel, AuthorizationModule],
  controllers: [CouponController],
  providers: [CouponService, CouponRepository],
})
export class CouponModule {}
