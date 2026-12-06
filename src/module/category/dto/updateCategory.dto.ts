import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class UpdateCategoryDTO {
  @IsString()
  @IsOptional()
  name: string;
}

export class CategoryBrandParamsDto {
  @IsMongoId()
  categoryId: string;

  @IsMongoId()
  brandId: string;
}
