import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Types } from 'mongoose';
import CouponRepository from 'src/DB/repositories/coupon.repository';
import { CreateCouponDTO } from './dto/createCoupon.dto';
import { UserDocument } from 'src/DB/models/user.model';
import { UpdateCouponDTO } from './dto/updateCoupon.dto';
import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';

@Injectable()
export class CouponService {
  constructor(private readonly couponRepo: CouponRepository) {}

  async createCoupon(data: CreateCouponDTO, user: UserDocument) {
    const { amount, code, expireDate, startDate } = data;

    if (
      await this.couponRepo.findOne({ filter: { code: code.toLowerCase() } })
    ) {
      throw new BadRequestException('coupon already exist');
    }

    return await this.couponRepo.create({
      createdBy: user._id,
      amount,
      code: code.toLowerCase(),
      expireDate,
      startDate,
    });
  }

  async getAllCoupons(query: GetPaginationDataDTO) {
    const { page, limit, search } = query;

    const data = await this.couponRepo.paginate({
      page,
      limit,
      search: {
        $or: search ? [{ name: { $regex: search, $options: 'i' } }] : [],
        isDeleted: { $ne: true },
      },
    });

    return data;
  }

  async updateCoupon(
    data: UpdateCouponDTO,
    id: Types.ObjectId,
    user: UserDocument,
  ) {
    const { amount, code, expireDate, startDate } = data;

    const coupon = await this.couponRepo.findOne({
      filter: { _id: id, createdBy: user._id },
    });

    if (!coupon) {
      throw new BadRequestException('coupon not exist');
    }

    if (code && code === coupon.code) {
      throw new ConflictException(
        'code not changed please make any change to update it',
      );
    }

    if (
      code &&
      (await this.couponRepo.findOne({ filter: { code, _id: { $ne: id } } }))
    ) {
      throw new ConflictException('coupon code already exist');
    }

    const finalStartDate = startDate ? new Date(startDate) : coupon.startDate;
    const finalExpireDate = expireDate
      ? new Date(expireDate)
      : coupon.expireDate;

    if (finalExpireDate <= finalStartDate) {
      throw new BadRequestException('expireDate must be after startDate');
    }

    return await this.couponRepo.findOneAndUpdate({
      filter: { _id: id },
      updateData: {
        amount: amount ?? coupon.amount,
        code: code ?? coupon.code,
        startDate: finalStartDate,
        expireDate: finalExpireDate,
      },
    });
  }

  async hardDeleteCoupon(id: Types.ObjectId, user: UserDocument) {
    const coupon = await this.couponRepo.findOne({
      filter: { _id: id, createdBy: user._id },
    });

    if (!coupon) {
      throw new BadRequestException('coupon not exist');
    }

    return await this.couponRepo.findOneAndDelete({
      filter: { _id: id },
    });
  }

  async softDeleteCoupon(id: Types.ObjectId, user: UserDocument) {
    const coupon = await this.couponRepo.findOne({
      filter: { _id: id, createdBy: user._id },
    });

    if (!coupon) {
      throw new BadRequestException('coupon not exist');
    }

    return await this.couponRepo.findOneAndUpdate({
      filter: { _id: id },
      updateData: {
        isDeleted: true,
        deletedBy: user._id,
      },
    });
  }
}
