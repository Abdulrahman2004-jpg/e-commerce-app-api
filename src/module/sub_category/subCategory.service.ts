import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { UserDocument } from 'src/DB/models/user.model';
import { Types, Connection } from 'mongoose';
import { randomUUID } from 'crypto';
import { S3Service } from 'src/common/services/s3.service';
import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';
import { IdDto } from 'src/common/DTO/id.dto';
import { InjectConnection } from '@nestjs/mongoose';
import SubCategoryRepository from 'src/DB/repositories/subCategory.repository';
import { CreateSubCategoryDTO } from './dto/createSubCategory.dto';
import { UpdateSubCategoryDTO } from './dto/updateSubCategory.dto';
import CategoryRepository from 'src/DB/repositories/category.repository';
import { CategoryDocument } from 'src/DB/models/category.model';
import type { SubCategoryDocument } from 'src/DB/models/subCategory.model';

@Injectable()
export class SubCategoryService {
  constructor(
    private readonly subCategoryRepo: SubCategoryRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly s3Service: S3Service,

    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  async createSubCategory(
    data: CreateSubCategoryDTO,
    id: Types.ObjectId,
    image: Express.Multer.File,
    user: UserDocument,
  ) {
    const { name } = data;

    const category = await this.categoryRepo.findById({ id });
    if (!category) {
      throw new ConflictException('Category Id Not Exist');
    }

    if (await this.subCategoryRepo.findOne({ filter: { name } })) {
      throw new ConflictException('SubCategory Name Already Exist');
    }

    const folderId = randomUUID();
    let imageFile: string;

    try {
      imageFile = await this.s3Service.uploadFile({
        file: image,
        path: `category/${category.s3FolderId}/subCategory/${folderId}`,
      });
    } catch {
      throw new InternalServerErrorException('failed to upload image');
    }

    const Category = await this.subCategoryRepo.create({
      name,
      image: imageFile,
      category: new Types.ObjectId(id),
      createdBy: user._id,
      s3FolderId: String(folderId),
    });

    return Category;
  }

  async getAllSubCategories(query: GetPaginationDataDTO) {
    const { page, limit, search } = query;

    const data = await this.subCategoryRepo.paginate({
      page,
      limit,
      search: {
        $or: search ? [{ name: { $regex: search, $options: 'i' } }] : [],
        isDeleted: { $ne: true },
      },
    });

    return data;
  }

  async updateSubCategory(
    data: UpdateSubCategoryDTO,
    id: Types.ObjectId,
    user: UserDocument,
    image?: Express.Multer.File,
  ) {
    const { name, categoryId } = data;

    if (!name && !categoryId && !image) {
      throw new BadRequestException(
        'at least one of name or categoryId or image is required',
      );
    }

    const subCategory = await this.subCategoryRepo.findOne({
      filter: {
        _id: id,
        createdBy: user._id,
      },
      options: {
        populate: 'category',
      },
    });

    if (!subCategory) {
      throw new BadRequestException('SubCategory Not Exist');
    }

    if (name && name == subCategory.name) {
      throw new ConflictException(
        'name not changed please make any change to update it',
      );
    }

    if (
      name &&
      (await this.subCategoryRepo.findOne({
        filter: { name, _id: { $ne: id } },
      }))
    ) {
      throw new ConflictException('subCategory Name Already Exist');
    }

    if (categoryId) {
      const category = await this.categoryRepo.findById({ id: categoryId });
      if (!category) throw new BadRequestException('this category not exist');
    }

    let updatedSubCategory: SubCategoryDocument | null;
    const oldImageFile = subCategory.image;
    let newImageFile: string | undefined;
    if (image) {
      try {
        newImageFile = await this.s3Service.uploadFile({
          file: image,
          path: `category/${(subCategory.category as CategoryDocument).s3FolderId}/subCategory/${subCategory.s3FolderId}`,
        });
      } catch {
        throw new InternalServerErrorException('failed to upload new logo');
      }
    }

    try {
      updatedSubCategory = await this.subCategoryRepo.findOneAndUpdate({
        filter: { _id: subCategory._id },
        updateData: {
          name: name ? name : subCategory.name,
          image: image ? newImageFile : subCategory.image,
          category: categoryId
            ? new Types.ObjectId(categoryId)
            : subCategory.category,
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
    return updatedSubCategory;
  }

  async softDeleteSubCategory(user: UserDocument, params: IdDto) {
    const { id } = params;

    const category = await this.subCategoryRepo.findOneAndUpdate({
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

  async hardDeleteSubCategory(user: UserDocument, params: IdDto) {
    const { id } = params;
    const session = await this.connection.startSession();

    session.startTransaction();
    try {
      const subCategory = await this.subCategoryRepo.findOneAndDelete({
        filter: {
          _id: id,
          createdBy: user._id,
        },
        options: {
          session,
          populate: 'category',
        },
      });
      if (!subCategory) {
        throw new BadRequestException('Brand Not exist');
      }
      try {
        await this.s3Service.deleteFolder(
          `category/${(subCategory.category as CategoryDocument).s3FolderId}/subCategory/${subCategory.s3FolderId}`,
        );
      } catch (error: unknown) {
        throw new InternalServerErrorException({
          message: 'fail to delete brand files',
          error: error,
        });
      }
      await session.commitTransaction();
      return subCategory;
    } catch (error: unknown) {
      await session.abortTransaction();
      return error;
    } finally {
      await session.endSession();
    }
  }
}
