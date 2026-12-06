import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Connection, Types } from 'mongoose';

import { BrandRepository } from 'src/DB/repositories/brand.repository';
import { type UserDocument } from 'src/DB/models/user.model';
import { S3Service } from 'src/common/services/s3.service';

import { CreateBrandDTO } from './dto/createBrand.dto';
import { UpdateBrandDTO } from './dto/updateBrand.dto';

import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';
import { IdDto } from 'src/common/DTO/id.dto';
import type { BrandDocument } from 'src/DB/models/brand.model';

export interface BrandPage {
  meta: {
    currentPage: number;
    totalPages: number;
    totalDoc: number;
    limit: number;
  };
  data: BrandDocument[];
}

@Injectable()
export class BrandService {
  constructor(
    private readonly brandRepo: BrandRepository,
    private readonly s3Service: S3Service,
    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  async createBrand(
    data: CreateBrandDTO,
    logo: Express.Multer.File,
    user: UserDocument,
  ) {
    const { name, slogan } = data;

    const existingBrand = await this.brandRepo.findOne({
      filter: { name },
    });

    if (existingBrand) {
      throw new ConflictException('Brand name already exists');
    }

    const folderId = randomUUID();
    let logoFile: string;

    try {
      logoFile = await this.s3Service.uploadFile({
        file: logo,
        path: `brand/${folderId}`,
      });
    } catch {
      throw new InternalServerErrorException('Failed to upload brand logo');
    }

    try {
      const brand = await this.brandRepo.create({
        name,
        slogan,
        logo: logoFile,
        createdBy: user._id,
        s3FolderId: folderId,
      });

      if (!brand) {
        throw new BadGatewayException('Failed to create brand');
      }

      return brand;
    } catch (error) {
      await this.s3Service.deleteFile(logoFile);
      throw error;
    }
  }

  async updateBrand(
    data: UpdateBrandDTO,
    id: Types.ObjectId,
    user: UserDocument,
  ) {
    const { name, slogan } = data;

    const brand = await this.brandRepo.findOne({
      filter: {
        _id: id,
        createdBy: user._id,
        isDeleted: { $ne: true },
      },
    });

    if (!brand) {
      throw new BadRequestException('Brand does not exist');
    }

    if (name && name === brand.name) {
      throw new ConflictException('Brand name has not changed');
    }

    if (slogan && slogan === brand.slogan) {
      throw new ConflictException('Brand slogan has not changed');
    }

    if (name) {
      const existingBrand = await this.brandRepo.findOne({
        filter: {
          name,
          _id: { $ne: id },
        },
      });

      if (existingBrand) {
        throw new ConflictException('Brand name already exists');
      }
    }

    return this.brandRepo.findOneAndUpdate({
      filter: {
        _id: id,
        createdBy: user._id,
      },
      updateData: {
        ...(name && { name }),
        ...(slogan && { slogan }),
        updatedBy: user._id,
      },
    });
  }

  async updateBrandLogo(
    id: Types.ObjectId,
    logo: Express.Multer.File,
    user: UserDocument,
  ) {
    const brand = await this.brandRepo.findOne({
      filter: {
        _id: id,
        createdBy: user._id,
        isDeleted: { $ne: true },
      },
    });

    if (!brand) {
      throw new BadRequestException('Brand does not exist');
    }

    let newLogoFile: string;

    try {
      newLogoFile = await this.s3Service.uploadFile({
        file: logo,
        path: `brand/${brand.s3FolderId}`,
      });
    } catch {
      throw new InternalServerErrorException('Failed to upload new logo');
    }

    let updatedBrand: BrandDocument | null;

    try {
      updatedBrand = await this.brandRepo.findOneAndUpdate({
        filter: {
          _id: brand._id,
          createdBy: user._id,
        },
        updateData: {
          logo: newLogoFile,
          updatedBy: user._id,
        },
      });

      if (!updatedBrand) {
        throw new BadRequestException('Failed to update brand logo');
      }
    } catch (error) {
      await this.s3Service.deleteFile(newLogoFile);
      throw error;
    }

    try {
      await this.s3Service.deleteFile(brand.logo);
    } catch {
      throw new InternalServerErrorException(
        'Logo updated, but the old logo could not be deleted',
      );
    }

    return updatedBrand;
  }

  async getAllBrands(query: GetPaginationDataDTO): Promise<BrandPage> {
    const { page, limit, search } = query;

    const result: unknown = await this.brandRepo.paginate({
      page,
      limit,
      search: {
        $or: search
          ? [
              { name: { $regex: search, $options: 'i' } },
              { slogan: { $regex: search, $options: 'i' } },
            ]
          : [],
        isDeleted: { $ne: true },
      },
    });
    return result as BrandPage;
  }

  async softDeleteBrand(user: UserDocument, params: IdDto) {
    const { id } = params;

    const brand = await this.brandRepo.findOneAndUpdate({
      filter: {
        _id: id,
        createdBy: user._id,
        isDeleted: { $ne: true },
      },
      updateData: {
        deletedBy: user._id,
        isDeleted: true,
      },
    });

    if (!brand) {
      throw new BadRequestException('Brand does not exist');
    }

    return brand;
  }

  async hardDeleteBrand(user: UserDocument, params: IdDto) {
    const { id } = params;
    const session = await this.connection.startSession();

    try {
      session.startTransaction();

      const brand = await this.brandRepo.findOneAndDelete({
        filter: {
          _id: id,
          createdBy: user._id,
        },
        options: {
          session,
        },
      });

      if (!brand) {
        throw new BadRequestException('Brand does not exist');
      }

      await session.commitTransaction();

      try {
        await this.s3Service.deleteFolder(`brand/${brand.s3FolderId}`);
      } catch {
        throw new InternalServerErrorException(
          'Brand deleted, but its files could not be deleted',
        );
      }

      return brand;
    } catch (error) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }

      throw error;
    } finally {
      await session.endSession();
    }
  }
}
