import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import CategoryRepository from 'src/DB/repositories/category.repository';
import { CreateCategoryDTO } from './dto/createCategory.dto';
import { UserDocument } from 'src/DB/models/user.model';
import { Types, Connection } from 'mongoose';
import { BrandRepository } from 'src/DB/repositories/brand.repository';
import { randomUUID } from 'crypto';
import { S3Service } from 'src/common/services/s3.service';
import { UpdateCategoryDTO } from './dto/updateCategory.dto';
import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';
import { IdDto } from 'src/common/DTO/id.dto';
import { InjectConnection } from '@nestjs/mongoose';
import type { CategoryDocument } from 'src/DB/models/category.model';

@Injectable()
export class CategoryService {
  constructor(
    private readonly categoryRepo: CategoryRepository,
    private readonly brandRepo: BrandRepository,
    private readonly s3Service: S3Service,

    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  async createCategory(
    data: CreateCategoryDTO,
    image: Express.Multer.File,
    user: UserDocument,
  ) {
    const { name, brands } = data;

    if (await this.categoryRepo.findOne({ filter: { name } })) {
      throw new ConflictException('Category Name Already Exist');
    }

    const strictBrandsIds = [...new Set(brands || [])].map(
      (id) => new Types.ObjectId(id),
    );

    if (
      brands &&
      (await this.brandRepo.find({ filter: { _id: { $in: strictBrandsIds } } }))
        .length != strictBrandsIds.length
    ) {
      throw new BadRequestException('there is some entered brands not exist');
    }

    const folderId = randomUUID();
    let imageFile: string;

    try {
      imageFile = await this.s3Service.uploadFile({
        file: image,
        path: `category/${folderId}`,
      });
    } catch {
      throw new InternalServerErrorException('failed to upload image');
    }

    const Category = await this.categoryRepo.create({
      name,
      brands: strictBrandsIds,
      image: imageFile,
      createdBy: user._id,
      s3FolderId: String(folderId),
    });

    return Category;
  }

  async getAllCategories(query: GetPaginationDataDTO) {
    const { page, limit, search } = query;

    const data = await this.categoryRepo.paginate({
      page,
      limit,
      search: {
        $or: search ? [{ name: { $regex: search, $options: 'i' } }] : [],
        isDeleted: { $ne: true },
      },
    });

    return data;
  }

  async getAllBrandsInCategory(id: Types.ObjectId) {
    const categoryBrands = await this.categoryRepo.findById({
      id,
      options: {
        populate: 'brands',
        select: 'brands',
      },
    });

    if (!categoryBrands) {
      throw new BadRequestException('category not exist');
    }

    return categoryBrands;
  }

  async updateCategory(
    data: UpdateCategoryDTO,
    id: Types.ObjectId,
    user: UserDocument,
    image?: Express.Multer.File,
  ) {
    const { name } = data;

    if (!name && !image) {
      throw new BadRequestException(
        'at least one of name or image is required',
      );
    }

    const category = await this.categoryRepo.findOne({
      filter: {
        _id: id,
        createdBy: user._id,
      },
    });

    if (!category) {
      throw new BadRequestException('category Not Exist');
    }

    if (name && name == category.name) {
      throw new ConflictException(
        'name not changed please make any change to update it',
      );
    }

    if (
      name &&
      (await this.categoryRepo.findOne({ filter: { name, _id: { $ne: id } } }))
    ) {
      throw new ConflictException('category Name Already Exist');
    }

    let updatedCategory: CategoryDocument | null;
    const oldImageFile = category.image;
    let newImageFile: string | undefined;
    if (image) {
      try {
        newImageFile = await this.s3Service.uploadFile({
          file: image,
          path: `category/${category.s3FolderId}`,
        });
      } catch {
        throw new InternalServerErrorException('failed to upload new logo');
      }
    }

    try {
      updatedCategory = await this.categoryRepo.findOneAndUpdate({
        filter: { _id: category._id },
        updateData: {
          name: name ? name : category.name,
          image: image ? newImageFile : category.image,
        },
      });
    } catch {
      if (newImageFile) {
        await this.s3Service.deleteFile(newImageFile);
      }
      throw new InternalServerErrorException('failed to update image');
    }

    try {
      await this.s3Service.deleteFile(oldImageFile);
    } catch (error) {
      console.error('failed to delete old image', error);
    }
    return updatedCategory;
  }

  async addBrandToCategory(
    categoryId: Types.ObjectId,
    brandId: Types.ObjectId,
    user: UserDocument,
  ) {
    const category = await this.categoryRepo.findOne({
      filter: {
        _id: categoryId,
        createdBy: user._id,
      },
    });

    if (!category) {
      throw new BadRequestException('this category not exist');
    }

    if (category.brands.includes(brandId)) {
      throw new BadRequestException('brand already exist in this category');
    }

    const brand = await this.brandRepo.findById({ id: brandId });

    if (!brand) {
      throw new BadRequestException('this brand is not exist');
    }

    return await this.categoryRepo.findOneAndUpdate({
      filter: { _id: categoryId },
      updateData: {
        $addToSet: { brands: brandId },
      },
    });
  }

  async removeBrandFromCategory(
    categoryId: Types.ObjectId,
    brandId: Types.ObjectId,
    user: UserDocument,
  ) {
    const category = await this.categoryRepo.findOne({
      filter: {
        _id: categoryId,
        createdBy: user._id,
      },
    });

    if (!category) {
      throw new BadRequestException('this category not exist');
    }

    if (!category.brands.includes(brandId)) {
      throw new BadRequestException('brand not exist in this category');
    }

    return await this.categoryRepo.findOneAndUpdate({
      filter: { _id: categoryId },
      updateData: {
        $pull: { brands: brandId },
      },
    });
  }

  async softDeleteCategory(user: UserDocument, params: IdDto) {
    const { id } = params;

    const category = await this.categoryRepo.findOneAndUpdate({
      filter: {
        _id: id,
        createdBy: user._id,
      },
      updateData: {
        deletedBy: user._id,
        isDeleted: true,
      },
    });

    if (!category) {
      throw new BadRequestException('Category Not exist');
    }

    return category;
  }

  async hardDeleteCategory(user: UserDocument, params: IdDto) {
    const { id } = params;
    const session = await this.connection.startSession();

    session.startTransaction();
    try {
      const category = await this.categoryRepo.findOneAndDelete({
        filter: {
          _id: id,
          createdBy: user._id,
        },
        options: {
          session,
        },
      });
      if (!category) {
        throw new BadRequestException('Brand Not exist');
      }
      try {
        await this.s3Service.deleteFolder(`category/${category.s3FolderId}`);
      } catch (error: unknown) {
        throw new InternalServerErrorException({
          message: 'fail to delete brand files',
          error: error,
        });
      }
      await session.commitTransaction();
      return category;
    } catch (error: unknown) {
      await session.abortTransaction();
      return error;
    } finally {
      await session.endSession();
    }
  }
}
