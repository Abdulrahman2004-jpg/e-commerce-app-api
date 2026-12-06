import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types, UpdateQuery } from 'mongoose';
import slugify from 'slugify';
import { Category, CategoryDocument } from './category.model';

@Schema()
export class SubCategory {
  @Prop({
    type: String,
    required: true,
    unique: true,
    trim: true,
  })
  name: string;

  @Prop({
    type: String,
    default: function (this: SubCategory) {
      return slugify(this.name, { replacement: '_', trim: true, lower: true });
    },
  })
  slug: string;

  @Prop({
    type: Types.ObjectId,
    ref: Category.name,
    required: true,
  })
  category: Types.ObjectId | CategoryDocument;

  @Prop({
    type: String,
    trim: true,
  })
  image: string;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  createdBy: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
  })
  updatedBy: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
  })
  deletedBy: Types.ObjectId;

  @Prop({
    type: Boolean,
  })
  isDeleted: boolean;

  @Prop({
    type: String,
    required: true,
  })
  s3FolderId: string;
}

export const SubCategorySchema = SchemaFactory.createForClass(SubCategory);

export type SubCategoryDocument = HydratedDocument<SubCategory>;
export const SubCategoryModel = MongooseModule.forFeatureAsync([
  {
    name: SubCategory.name,
    useFactory: function () {
      const SubCategory = SubCategorySchema;
      SubCategory.pre(['updateOne', 'findOneAndUpdate'], function () {
        const updatedData = this.getUpdate() as UpdateQuery<SubCategory>;

        if (typeof updatedData?.name === 'string') {
          updatedData.slug = slugify(updatedData.name, {
            replacement: '_',
            trim: true,
            lower: true,
          });
        }
      });

      return SubCategory;
    },
  },
]);
