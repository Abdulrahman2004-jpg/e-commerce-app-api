import { PartialType } from '@nestjs/mapped-types';

import { AtLeastOne } from 'src/common/decorators/atLeastOne.decorator';
import { CreateBrandDTO } from './createBrand.dto';

@AtLeastOne(['name', 'slogan'])
export class UpdateBrandDTO extends PartialType(CreateBrandDTO) {}
