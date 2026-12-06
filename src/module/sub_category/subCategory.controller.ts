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
import { CreateSubCategoryDTO } from './dto/createSubCategory.dto';
import { SubCategoryService } from './subCategory.service';
import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';
import { UpdateSubCategoryDTO } from './dto/updateSubCategory.dto';

@Controller('subCategory')
export class SubCategoryController {
  constructor(private readonly subCategoryService: SubCategoryService) {}

  @Post('createSubCategory/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  @UseInterceptors(FileInterceptor('image', multerCloud({})))
  async createSubCategory(
    @Body() data: CreateSubCategoryDTO,
    @GetUser() user: UserDocument,
    @Param() categoryId_params: IdDto,
    @UploadedFile() image: Express.Multer.File,
  ) {
    const { id } = categoryId_params;
    return await this.subCategoryService.createSubCategory(
      data,
      id,
      image,
      user,
    );
  }

  @Get()
  async getSubCategories(@Query() data: GetPaginationDataDTO) {
    return await this.subCategoryService.getAllSubCategories(data);
  }

  @Patch('updateSubCategory/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  @UseInterceptors(FileInterceptor('image', multerCloud({})))
  async updateSubCategory(
    @Body() data: UpdateSubCategoryDTO = {} as UpdateSubCategoryDTO, // to avoid internalServerError in case you don't send name
    @GetUser() user: UserDocument,
    @Param() params: IdDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    const { id } = params;
    return await this.subCategoryService.updateSubCategory(
      data,
      id,
      user,
      image,
    );
  }

  @Delete('softDelete/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async softDeleteCategory(
    @GetUser() user: UserDocument,
    @Param() data: IdDto,
  ) {
    return await this.subCategoryService.softDeleteSubCategory(user, data);
  }

  @Delete('hardDelete/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async hardDeleteCategory(
    @GetUser() user: UserDocument,
    @Param() data: IdDto,
  ) {
    return await this.subCategoryService.hardDeleteSubCategory(user, data);
  }
}
