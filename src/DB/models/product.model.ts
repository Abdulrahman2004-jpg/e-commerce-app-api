import { MongooseModule, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types, UpdateQuery } from 'mongoose';
import slugify from 'slugify';
import { Category } from './category.model';
import { SubCategory } from './subCategory.model';
import { Brand } from './brand.model';

@Schema()
export class Product {
  @Prop({
    type: String,
    required: true,
    trim: true,
  })
  name: string;

  @Prop({
    type: String,
    default: function (this: Product) {
      return slugify(this.name, { replacement: '_', trim: true, lower: true });
    },
  })
  slug: string;

  @Prop({
    type: String,
    required: true,
    trim: true,
    min: 5,
  })
  description: string;

  @Prop({
    type: Types.ObjectId,
    ref: Category.name,
    required: true,
  })
  categoryId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: SubCategory.name,
    required: true,
  })
  subCategoryId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: Brand.name,
    required: true,
  })
  brandId: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    trim: true,
  })
  mainImage: string;

  @Prop({
    type: [String],
    trim: true,
  })
  subImages: string[];

  @Prop({
    type: Number,
    required: true,
    trim: true,
  })
  originalPrice: number;

  @Prop({
    type: Number,
    required: true,
    trim: true,
  })
  afterDiscountPrice: number;

  @Prop({
    type: Number,
    trim: true,
  })
  discount: number;

  @Prop({
    type: Number,
    required: true,
    trim: true,
  })
  stock: number;

  @Prop({
    type: Number,
    trim: true,
  })
  rateNum: number;

  @Prop({
    type: Number,
    trim: true,
  })
  rateAvg: number;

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

export const ProductSchema = SchemaFactory.createForClass(Product);

export type ProductDocument = HydratedDocument<Product>;
export const ProductModel = MongooseModule.forFeatureAsync([
  {
    name: Product.name,
    useFactory: function () {
      const Product = ProductSchema;
      Product.pre(['updateOne', 'findOneAndUpdate'], function () {
        const updatedData = this.getUpdate() as UpdateQuery<Product>;

        if (typeof updatedData?.name === 'string') {
          updatedData.slug = slugify(updatedData.name, {
            replacement: '_',
            trim: true,
            lower: true,
          });
        }
      });

      return Product;
    },
  },
]);
