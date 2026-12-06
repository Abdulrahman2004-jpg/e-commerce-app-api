import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Order } from '../models/order.model';
import { BaseRepository } from './base.repository';

@Injectable()
class OrderRepository extends BaseRepository<Order> {
  constructor(
    @InjectModel(Order.name)
    protected readonly orderModel: Model<Order>,
  ) {
    super(orderModel);
  }
}

export default OrderRepository;
