import { Type } from 'class-transformer';
import {
  IsDate,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  Min,
  Validate,
} from 'class-validator';
import { DateValidator } from 'src/common/decorators/validDate.decorator';

export class CreateCouponDTO {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsNumber()
  @IsNotEmpty()
  @Min(1)
  @Max(100)
  amount: number;

  @IsDate()
  @IsNotEmpty()
  @Type(() => Date)
  @Validate(DateValidator)
  startDate: Date;

  @IsDate()
  @IsNotEmpty()
  @Type(() => Date)
  expireDate: Date;
}
