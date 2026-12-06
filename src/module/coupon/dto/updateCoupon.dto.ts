import { PartialType } from '@nestjs/mapped-types';
import { AtLeastOne } from 'src/common/decorators/atLeastOne.decorator';
import { CreateCouponDTO } from './createCoupon.dto';

@AtLeastOne(['amount', 'code', 'expireDate', 'startDate'])
export class UpdateCouponDTO extends PartialType(CreateCouponDTO) {}
