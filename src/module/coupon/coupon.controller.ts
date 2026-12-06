import { CouponService } from './coupon.service';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Auth } from 'src/common/decorators/auth.decorator';
import { RoleEnum } from 'src/common/enum/user.enum';
import type { UserDocument } from 'src/DB/models/user.model';
import { GetUser } from 'src/common/decorators/user.decorator';
import { CreateCouponDTO } from './dto/createCoupon.dto';
import { IdDto } from 'src/common/DTO/id.dto';
import { UpdateCouponDTO } from './dto/updateCoupon.dto';
import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';

@Controller('coupon')
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  @Post('createCoupon')
  @Auth({ access_role: [RoleEnum.admin] })
  async createProduct(
    @Body() data: CreateCouponDTO,
    @GetUser() user: UserDocument,
  ) {
    return await this.couponService.createCoupon(data, user);
  }

  @Get()
  async getCoupons(@Query() data: GetPaginationDataDTO) {
    return await this.couponService.getAllCoupons(data);
  }

  @Patch('updateCoupon/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async updateCoupon(
    @Body() data: UpdateCouponDTO,
    @GetUser() user: UserDocument,
    @Param() params: IdDto,
  ) {
    const { id } = params;
    return await this.couponService.updateCoupon(data, id, user);
  }

  @Delete('hardDeleteCoupon/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async hardDeleteCoupon(
    @GetUser() user: UserDocument,
    @Param() params: IdDto,
  ) {
    const { id } = params;
    return await this.couponService.hardDeleteCoupon(id, user);
  }

  @Delete('softDeleteCoupon/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async softDeleteCoupon(
    @GetUser() user: UserDocument,
    @Param() params: IdDto,
  ) {
    const { id } = params;
    return await this.couponService.softDeleteCoupon(id, user);
  }
}
