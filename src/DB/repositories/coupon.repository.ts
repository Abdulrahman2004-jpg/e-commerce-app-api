import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Coupon } from '../models/coupon.model';
import { BaseRepository } from './base.repository';

@Injectable()
class CouponRepository extends BaseRepository<Coupon> {
  constructor(
    @InjectModel(Coupon.name)
    protected readonly couponModel: Model<Coupon>,
  ) {
    super(couponModel);
  }
}

export default CouponRepository;
