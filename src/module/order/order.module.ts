import { Module } from '@nestjs/common';
import { OrderController } from './order.controller';
import { OrderService } from './order.service';
import { OrderModel } from 'src/DB/models/order.model';
import { UserModel } from 'src/DB/models/user.model';
import { CartModel } from 'src/DB/models/cart.model';
import { AuthorizationModule } from 'src/common/authModule/authorization.module';
import UserRepository from 'src/DB/repositories/user.repository';
import CartRepository from 'src/DB/repositories/cart.repository';
import OrderRepository from 'src/DB/repositories/order.repository';
import CouponRepository from 'src/DB/repositories/coupon.repository';
import { CouponModel } from 'src/DB/models/coupon.model';
import { ProductModel } from 'src/DB/models/product.model';
import ProductRepository from 'src/DB/repositories/product.repository';
import { StripeService } from 'src/common/services/paymentService/stripe.service';

@Module({
  imports: [
    OrderModel,
    UserModel,
    CartModel,
    ProductModel,
    CouponModel,
    AuthorizationModule,
  ],
  controllers: [OrderController],
  providers: [
    OrderService,
    UserRepository,
    CartRepository,
    OrderRepository,
    ProductRepository,
    CouponRepository,
    StripeService,
  ],
})
export class OrderModule {}
