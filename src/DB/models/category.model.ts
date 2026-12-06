import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types, UpdateQuery } from 'mongoose';
import slugify from 'slugify';
import { Brand } from './brand.model';

@Schema()
export class Category {
  @Prop({
    type: String,
    required: true,
    unique: true,
    trim: true,
  })
  name: string;

  @Prop({
    type: String,
    default: function (this: Category) {
      return slugify(this.name, { replacement: '_', trim: true, lower: true });
    },
  })
  slug: string;

  @Prop({
    type: [{ type: Types.ObjectId, ref: Brand.name }],
  })
  brands: Types.ObjectId[];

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

export const CategorySchema = SchemaFactory.createForClass(Category);

export type CategoryDocument = HydratedDocument<Category>;
export const CategoryModel = MongooseModule.forFeatureAsync([
  {
    name: Category.name,
    useFactory: function () {
      const Category = CategorySchema;
      Category.pre(['updateOne', 'findOneAndUpdate'], function () {
        const updatedData = this.getUpdate() as UpdateQuery<Category>;

        if (typeof updatedData?.name === 'string') {
          updatedData.slug = slugify(updatedData.name, {
            replacement: '_',
            trim: true,
            lower: true,
          });
        }
      });

      return Category;
    },
  },
]);
