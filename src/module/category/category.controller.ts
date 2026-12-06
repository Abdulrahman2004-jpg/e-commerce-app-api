import { RoleEnum } from 'src/common/enum/user.enum';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { multerCloud } from 'src/common/utils/multer/multer.utils';
import { Auth } from 'src/common/decorators/auth.decorator';
import type { UserDocument } from 'src/DB/models/user.model';
import { GetUser } from 'src/common/decorators/user.decorator';
import { IdDto } from 'src/common/DTO/id.dto';
import { CreateCategoryDTO } from './dto/createCategory.dto';
import { CategoryService } from './category.service';
import {
  CategoryBrandParamsDto,
  UpdateCategoryDTO,
} from './dto/updateCategory.dto';
import { Types } from 'mongoose';
import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';

@Controller('category')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @Post('createCategory')
  @Auth({ access_role: [RoleEnum.admin] })
  @UseInterceptors(FileInterceptor('image', multerCloud({})))
  async createCategory(
    @Body() data: CreateCategoryDTO,
    @GetUser() user: UserDocument,
    @UploadedFile() image: Express.Multer.File,
  ) {
    return await this.categoryService.createCategory(data, image, user);
  }

  @Get()
  async getCategories(@Query() data: GetPaginationDataDTO) {
    return await this.categoryService.getAllCategories(data);
  }

  @Get(':id/brands')
  async getCategoryBrands(@Param() params: IdDto) {
    const { id } = params;
    console.log({ id });

    return await this.categoryService.getAllBrandsInCategory(id);
  }

  @Patch('updateCategory/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  @UseInterceptors(FileInterceptor('image', multerCloud({})))
  async updateCategory(
    @Body() data: UpdateCategoryDTO = {} as UpdateCategoryDTO, // to avoid internalServerError in case you don't send name
    @GetUser() user: UserDocument,
    @Param() params: IdDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    const { id } = params;
    return await this.categoryService.updateCategory(data, id, user, image);
  }

  @Patch(':categoryId/addBrand/:brandId')
  @Auth({ access_role: [RoleEnum.admin] })
  async addBrandToCategory(
    @GetUser() user: UserDocument,
    @Param() params: CategoryBrandParamsDto,
  ) {
    const { categoryId, brandId } = params;
    const categoryId_objectId = new Types.ObjectId(categoryId);
    const brandId_objectId = new Types.ObjectId(brandId);

    return await this.categoryService.addBrandToCategory(
      categoryId_objectId,
      brandId_objectId,
      user,
    );
  }

  @Patch(':categoryId/removeBrand/:brandId')
  @Auth({ access_role: [RoleEnum.admin] })
  async removeBrandFromCategory(
    @GetUser() user: UserDocument,
    @Param() params: CategoryBrandParamsDto,
  ) {
    const { categoryId, brandId } = params;
    const categoryId_objectId = new Types.ObjectId(categoryId);
    const brandId_objectId = new Types.ObjectId(brandId);

    return await this.categoryService.removeBrandFromCategory(
      categoryId_objectId,
      brandId_objectId,
      user,
    );
  }

  @Delete('softDelete/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async softDeleteCategory(
    @GetUser() user: UserDocument,
    @Param() data: IdDto,
  ) {
    return await this.categoryService.softDeleteCategory(user, data);
  }

  @Delete('hardDelete/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async hardDeleteCategory(
    @GetUser() user: UserDocument,
    @Param() data: IdDto,
  ) {
    return await this.categoryService.hardDeleteCategory(user, data);
  }
}
