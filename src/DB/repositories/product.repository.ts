import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Product } from '../models/product.model';
import { BaseRepository } from './base.repository';

@Injectable()
class ProductRepository extends BaseRepository<Product> {
  constructor(
    @InjectModel(Product.name)
    protected readonly productModel: Model<Product>,
  ) {
    super(productModel);
  }
}

export default ProductRepository;
