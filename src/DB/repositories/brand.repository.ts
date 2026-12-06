import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Brand } from '../models/brand.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class BrandRepository extends BaseRepository<Brand> {
  constructor(
    @InjectModel(Brand.name)
    protected readonly brandModel: Model<Brand>,
  ) {
    super(brandModel);
  }
}
