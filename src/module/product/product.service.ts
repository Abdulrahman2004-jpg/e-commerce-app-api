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
import { InjectConnection } from '@nestjs/mongoose';
import { CreateProductDTO } from './dto/createProduct.dto';
import ProductRepository from 'src/DB/repositories/product.repository';
import CategoryRepository from 'src/DB/repositories/category.repository';
import SubCategoryRepository from 'src/DB/repositories/subCategory.repository';
import { StorageEnum } from 'src/common/enum/multer.enum';
import {
  PlacementProductDTO,
  UpdateProductInfoDTO,
} from './dto/updateProduct.dto';
import UserRepository from 'src/DB/repositories/user.repository';
import type { ProductDocument } from 'src/DB/models/product.model';

@Injectable()
export class ProductService {
  constructor(
    private readonly productRepo: ProductRepository,
    private readonly userRepo: UserRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly subCategoryRepo: SubCategoryRepository,
    private readonly s3Service: S3Service,

    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  async createProduct(
    data: CreateProductDTO,
    files: {
      mainImage: Express.Multer.File[];
      subImages: Express.Multer.File[];
    },
    user: UserDocument,
  ) {
    const {
      name,
      brandId,
      categoryId,
      subCategoryId,
      description,
      originalPrice,
      stock,
      discount,
    } = data;

    const categoryResult = await this.categoryRepo.findById({ id: categoryId });

    console.log({ brandId, categoryId, subCategoryId });

    if (!categoryResult) {
      throw new ConflictException('Category Not Exist');
    }

    if (
      !(await this.subCategoryRepo.findOne({
        filter: {
          _id: new Types.ObjectId(subCategoryId),
          category: new Types.ObjectId(categoryId),
        },
      }))
    ) {
      throw new ConflictException('SubCategory Not Exist');
    }

    if (!categoryResult.brands.includes(new Types.ObjectId(brandId))) {
      throw new ConflictException('This Brand Not Exist In This Category');
    }

    const offeredPrice =
      originalPrice - (originalPrice * (discount || 0)) / 100;

    const folderId = randomUUID();
    let mainImageFile: string;
    let subImagesFiles: string[] | undefined;

    try {
      mainImageFile = await this.s3Service.uploadFile({
        file: files.mainImage[0],
        path: `Product/${folderId}/mainImage`,
      });
    } catch {
      throw new InternalServerErrorException('failed to upload mainImage');
    }

    if (files.subImages && files.subImages.length > 0) {
      try {
        subImagesFiles = await this.s3Service.uploadFiles({
          store_type: StorageEnum.memory,
          files: files.subImages,
          path: `Product/${folderId}/subImages`,
        });
      } catch {
        try {
          await this.s3Service.deleteFile(mainImageFile);
        } catch (error) {
          console.error(
            'failed to cleanup mainImage after subImages failure:',
            error,
          );
        }
        throw new InternalServerErrorException('failed to upload subImage');
      }
    }

    let createdProduct: ProductDocument | undefined;
    try {
      createdProduct = await this.productRepo.create({
        name,
        description,
        brandId: new Types.ObjectId(brandId),
        categoryId: new Types.ObjectId(categoryId),
        subCategoryId: new Types.ObjectId(subCategoryId),
        originalPrice,
        discount,
        stock,
        afterDiscountPrice: offeredPrice,
        mainImage: mainImageFile,
        subImages: subImagesFiles,
        createdBy: user._id,
        s3FolderId: String(folderId),
      });
    } catch {
      await this.s3Service.deleteFile(mainImageFile);
      if (subImagesFiles) {
        await this.s3Service.deleteFiles(subImagesFiles);
      }
    }

    return createdProduct;
  }

  async updateProductInfo(
    data: UpdateProductInfoDTO,
    id: Types.ObjectId,
    user: UserDocument,
  ) {
    const { name, description, stock, discount, originalPrice } = data;

    const product = await this.productRepo.findOne({
      filter: { _id: id, createdBy: user._id },
    });

    if (!product) {
      throw new BadRequestException('product not exist');
    }

    let offeredPrice;
    if (originalPrice && discount) {
      offeredPrice = originalPrice - (originalPrice * discount) / 100;
    } else if (originalPrice) {
      offeredPrice = originalPrice - (originalPrice * product.discount) / 100;
    } else if (discount) {
      offeredPrice =
        product.originalPrice - (product.originalPrice * discount) / 100;
    }

    return await this.productRepo.findOneAndUpdate({
      filter: { _id: id },
      updateData: {
        name: name ?? product.name,
        description: description ?? product.description,
        stock: stock ?? product.stock,
        originalPrice: originalPrice ?? product.originalPrice,
        discount: discount ?? product.discount,
        afterDiscountPrice: offeredPrice,
      },
    });
  }

  async placementProduct(
    data: PlacementProductDTO,
    id: Types.ObjectId,
    user: UserDocument,
  ) {
    const { categoryId, subCategoryId, brandId } = data;

    const product = await this.productRepo.findOne({
      filter: { _id: id, createdBy: user._id },
    });

    if (!product) {
      throw new BadRequestException('product not exist');
    }

    const finalCategoryId = categoryId ?? product.categoryId;
    const finalSubCategoryId = subCategoryId ?? product.subCategoryId;
    const finalBrandId = brandId ?? product.brandId;

    if (categoryId) {
      const category = await this.categoryRepo.findById({
        id: finalCategoryId,
      });
      if (!category) {
        throw new BadRequestException('this category not exist');
      }

      const subCategory = await this.subCategoryRepo.findOne({
        filter: {
          _id: new Types.ObjectId(finalSubCategoryId),
          category: new Types.ObjectId(finalCategoryId),
        },
      });
      if (!subCategory) {
        throw new BadRequestException(
          'this subCategory not exist in the selected category',
        );
      }

      if (!category.brands.includes(new Types.ObjectId(finalBrandId))) {
        throw new BadRequestException(
          'this brand not exist in the selected category',
        );
      }
    } else if (subCategoryId) {
      const subCategory = await this.subCategoryRepo.findOne({
        filter: {
          _id: new Types.ObjectId(finalSubCategoryId),
          category: new Types.ObjectId(finalCategoryId),
        },
      });
      if (!subCategory) {
        throw new BadRequestException(
          'this subCategory not exist in the current category',
        );
      }
    } else if (brandId) {
      const category = await this.categoryRepo.findById({
        id: finalCategoryId,
      });
      if (!category?.brands.includes(new Types.ObjectId(finalBrandId))) {
        throw new BadRequestException(
          'this brand exist in  the current category',
        );
      }
    }

    return await this.productRepo.findOneAndUpdate({
      filter: { _id: id },
      updateData: {
        categoryId: new Types.ObjectId(finalCategoryId),
        subCategoryId: new Types.ObjectId(finalSubCategoryId),
        brandId: new Types.ObjectId(finalBrandId),
      },
    });
  }

  async addToWishList(productId: Types.ObjectId, user: UserDocument) {
    const product = await this.productRepo.findOne({
      filter: { _id: productId, createdBy: user._id },
    });

    if (!product) {
      throw new BadRequestException('product not exist');
    }

    let isExist: boolean = false;

    const productExist = await this.userRepo.findOneAndUpdate({
      filter: {
        _id: user._id,
        wishList: { $in: [productId] },
      },
      updateData: {
        $pull: {
          wishList: productId,
        },
      },
    });

    if (!productExist) {
      await this.userRepo.findOneAndUpdate({
        filter: {
          _id: user._id,
        },
        updateData: {
          $addToSet: {
            wishList: productId,
          },
        },
      });
      isExist = true;
    }

    return isExist
      ? { message: 'product added successfully to wishList' }
      : { message: 'product removed successfully from wishList' };
  }
}
