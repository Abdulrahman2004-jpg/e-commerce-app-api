import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { User } from './user.model';
import { Product } from './product.model';
import type { ProductDocument } from './product.model';

@Schema()
export class CartProduct {
  @Prop({
    type: Types.ObjectId,
    ref: Product.name,
    required: true,
  })
  productId: Types.ObjectId | ProductDocument;

  @Prop({
    type: Number,
    required: true,
  })
  quantity: number;

  @Prop({
    type: Number,
    required: true,
  })
  finalPrice: number;
}

@Schema()
export class Cart {
  @Prop({
    type: [CartProduct],
    required: true,
  })
  products: CartProduct[];

  @Prop({
    type: Number,
  })
  subTotal: number;

  @Prop({
    type: Types.ObjectId,
    ref: User.name,
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: User.name,
  })
  deletedBy: Types.ObjectId;

  @Prop({
    type: Boolean,
  })
  isDeleted: boolean;
}

export const CartSchema = SchemaFactory.createForClass(Cart);

export type CartDocument = HydratedDocument<Cart>;
// export const CartModel = MongooseModule.forFeature([{name:Cart.name , schema:CartSchema}])
export const CartModel = MongooseModule.forFeatureAsync([
  {
    name: Cart.name,
    useFactory: function () {
      const Cart = CartSchema;
      Cart.pre(['save'], function () {
        // to calculate tne total price each time
        this.subTotal = this.products.reduce(
          (total, product) => total + product.quantity * product.finalPrice,
          0,
        );
      });

      return Cart;
    },
  },
]);
