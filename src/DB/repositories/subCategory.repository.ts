import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { SubCategory } from '../models/subCategory.model';
import { BaseRepository } from './base.repository';

@Injectable()
class SubCategoryRepository extends BaseRepository<SubCategory> {
  constructor(
    @InjectModel(SubCategory.name)
    protected readonly subCategoryModel: Model<SubCategory>,
  ) {
    super(subCategoryModel);
  }
}

export default SubCategoryRepository;
