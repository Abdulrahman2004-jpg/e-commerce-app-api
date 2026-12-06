import { Type } from 'class-transformer';
import {
  IsMongoId,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { Types } from 'mongoose';
import { AtLeastOne } from 'src/common/decorators/atLeastOne.decorator';

@AtLeastOne(['name', 'description', 'stock', 'discount', 'originalPrice'])
export class UpdateProductInfoDTO {
  @IsString()
  @IsOptional()
  name: string;

  @IsString()
  @IsOptional()
  description: string;

  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  @IsOptional()
  originalPrice: number;

  @IsNumber()
  @IsPositive()
  @IsOptional()
  @Type(() => Number)
  discount?: number;

  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  @IsOptional()
  stock: number;
}

@AtLeastOne(['brandId', 'subCategoryId', 'categoryId'])
export class PlacementProductDTO {
  @IsMongoId()
  @IsOptional()
  @Type(() => Types.ObjectId)
  categoryId: Types.ObjectId;

  @IsMongoId()
  @IsOptional()
  @Type(() => Types.ObjectId)
  subCategoryId: Types.ObjectId;

  @IsMongoId()
  @IsOptional()
  @Type(() => Types.ObjectId)
  brandId: Types.ObjectId;
}
