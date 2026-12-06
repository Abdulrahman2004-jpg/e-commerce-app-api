import { Type } from 'class-transformer';
import {
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';
import { Types } from 'mongoose';

export class CreateProductDTO {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsMongoId()
  @IsNotEmpty()
  @Type(() => Types.ObjectId)
  categoryId: Types.ObjectId;

  @IsMongoId()
  @IsNotEmpty()
  @Type(() => Types.ObjectId)
  subCategoryId: Types.ObjectId;

  @IsMongoId()
  @IsNotEmpty()
  @Type(() => Types.ObjectId)
  brandId: Types.ObjectId;

  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  @IsNotEmpty()
  originalPrice: number;

  @IsNumber()
  @IsPositive()
  @IsOptional()
  @Type(() => Number)
  discount?: number;

  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  @IsNotEmpty()
  stock: number;
}
