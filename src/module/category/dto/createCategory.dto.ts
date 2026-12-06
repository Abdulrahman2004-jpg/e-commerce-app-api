import { IsNotEmpty, IsString, Validate } from 'class-validator';
import { Types } from 'mongoose';
import { ValidateIds } from 'src/common/validations/ids.validation';

export class CreateCategoryDTO {
  @IsString()
  @IsNotEmpty()
  name: string;

  @Validate(ValidateIds)
  brands: Types.ObjectId[];
}
