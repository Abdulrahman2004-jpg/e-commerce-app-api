import { PartialType } from '@nestjs/mapped-types';
import { AtLeastOne } from 'src/common/decorators/atLeastOne.decorator';
import { CreateOrderDTO } from './createOrder.dto';

@AtLeastOne(['amount', 'code', 'expireDate', 'startDate'])
export class UpdateCouponDTO extends PartialType(CreateOrderDTO) {}
