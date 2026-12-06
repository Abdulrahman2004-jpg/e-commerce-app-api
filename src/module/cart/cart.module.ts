import { Module } from '@nestjs/common';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { CartModel } from 'src/DB/models/cart.model';
import { UserModel } from 'src/DB/models/user.model';
import { ProductModel } from 'src/DB/models/product.model';
import { AuthorizationModule } from 'src/common/authModule/authorization.module';
import UserRepository from 'src/DB/repositories/user.repository';
import ProductRepository from 'src/DB/repositories/product.repository';
import CartRepository from 'src/DB/repositories/cart.repository';

@Module({
  imports: [CartModel, UserModel, ProductModel, AuthorizationModule],
  controllers: [CartController],
  providers: [CartService, CartRepository, UserRepository, ProductRepository],
})
export class CartModule {}
