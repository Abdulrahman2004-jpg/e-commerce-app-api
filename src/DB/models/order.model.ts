import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { User } from './user.model';
import { Cart, CartDocument } from './cart.model';
import {
  OrderStatusEnum,
  PaymentMethodEnum,
  PaymentStatusEnum,
} from 'src/common/enum/order.enum';
import { Coupon, CouponDocument } from './coupon.model';

@Schema()
export class Order {
  @Prop({
    type: Types.ObjectId,
    ref: User.name,
    required: true,
  })
  user: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: Cart.name,
    required: true,
  })
  cart: Types.ObjectId | CartDocument;

  @Prop({
    type: String,
    required: true,
  })
  phone: string;

  @Prop({
    type: String,
    required: true,
  })
  address: string;

  @Prop({
    type: Number,
    required: true,
  })
  totalPrice: number;

  @Prop({
    type: Types.ObjectId,
    ref: Coupon.name,
  })
  coupon: Types.ObjectId | CouponDocument;

  @Prop({
    type: String,
    enum: PaymentMethodEnum,
    required: true,
  })
  paymentMethod: PaymentMethodEnum;

  @Prop({
    type: String,
    enum: OrderStatusEnum,
  })
  orderStatus: OrderStatusEnum;

  @Prop({
    type: String,
    enum: PaymentStatusEnum,
    required: true,
  })
  paymentStatus: PaymentStatusEnum;

  @Prop({
    type: {
      paidAt: Date,
      deliveredAt: Date,
      receivedBy: { type: Types.ObjectId, ref: User.name },
      refundedAt: Date,
      refundedBy: { type: Types.ObjectId, ref: User.name },
    },
  })
  orderInfo: object;

  @Prop({
    type: String,
  })
  paymentIntent: string;
}

export const OrderSchema = SchemaFactory.createForClass(Order);

export type OrderDocument = HydratedDocument<Order>;

export const OrderModel = MongooseModule.forFeature([
  { name: Order.name, schema: OrderSchema },
]);
