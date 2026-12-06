import { Type } from 'class-transformer';
import { IsMongoId, IsOptional, IsString } from 'class-validator';
import { Types } from 'mongoose';

export class UpdateSubCategoryDTO {
  @IsString()
  @IsOptional()
  name: string;

  @IsMongoId()
  @IsOptional()
  @Type(() => Types.ObjectId)
  categoryId: Types.ObjectId;
}
