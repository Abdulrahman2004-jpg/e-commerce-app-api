import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { User } from './user.model';

@Schema()
export class Coupon {
  @Prop({
    type: [{ type: Types.ObjectId, ref: User.name }],
  })
  usedBy: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: User.name,
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({
    type: Number,
    min: 1,
    max: 100,
    required: true,
  })
  amount: number;

  @Prop({
    type: String,
    lowercase: true,
    unique: true,
    required: true,
  })
  code: string;

  @Prop({
    type: Date,
    required: true,
  })
  startDate: Date;

  @Prop({
    type: Date,
    required: true,
  })
  expireDate: Date;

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

export const CouponSchema = SchemaFactory.createForClass(Coupon);

export type CouponDocument = HydratedDocument<Coupon>;

export const CouponModel = MongooseModule.forFeature([
  { name: Coupon.name, schema: CouponSchema },
]);
