import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Cart } from '../models/cart.model';
import { BaseRepository } from './base.repository';

@Injectable()
class CartRepository extends BaseRepository<Cart> {
  constructor(
    @InjectModel(Cart.name)
    protected readonly cartModel: Model<Cart>,
  ) {
    super(cartModel);
  }
}

export default CartRepository;
