import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Category } from '../models/category.model';
import { BaseRepository } from './base.repository';

@Injectable()
class CategoryRepository extends BaseRepository<Category> {
  constructor(
    @InjectModel(Category.name)
    protected readonly categoryModel: Model<Category>,
  ) {
    super(categoryModel);
  }
}

export default CategoryRepository;
