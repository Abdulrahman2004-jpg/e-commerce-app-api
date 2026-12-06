import { IsNotEmpty, IsString } from 'class-validator';

export class CreateSubCategoryDTO {
  @IsString()
  @IsNotEmpty()
  name: string;
}
