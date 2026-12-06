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
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { RoleEnum } from 'src/common/enum/user.enum';
import { Auth } from 'src/common/decorators/auth.decorator';
import { GetUser } from 'src/common/decorators/user.decorator';
import { multerCloud } from 'src/common/utils/multer/multer.utils';

import type { UserDocument } from 'src/DB/models/user.model';

import { BrandService } from './brand.service';
import { CreateBrandDTO } from './dto/createBrand.dto';
import { UpdateBrandDTO } from './dto/updateBrand.dto';

import { IdDto } from 'src/common/DTO/id.dto';
import { GetPaginationDataDTO } from 'src/common/DTO/getPaginationData.dto';
import type { BrandPage } from './brand.service';

@Controller('brand')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  @Post('createBrand')
  @Auth({ access_role: [RoleEnum.admin] })
  @UseInterceptors(FileInterceptor('logo', multerCloud({})))
  async createBrand(
    @Body() data: CreateBrandDTO,
    @GetUser() user: UserDocument,
    @UploadedFile() logo: Express.Multer.File,
  ) {
    if (!logo) {
      throw new BadRequestException('Brand logo is required');
    }

    return this.brandService.createBrand(data, logo, user);
  }

  @Patch('updateBrand/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async updateBrand(
    @Body() data: UpdateBrandDTO,
    @Param() params: IdDto,
    @GetUser() user: UserDocument,
  ) {
    return this.brandService.updateBrand(data, params.id, user);
  }

  @Patch('updateBrandLogo/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  @UseInterceptors(FileInterceptor('logo', multerCloud({})))
  async updateBrandLogo(
    @UploadedFile() logo: Express.Multer.File,
    @Param() params: IdDto,
    @GetUser() user: UserDocument,
  ) {
    if (!logo) {
      throw new BadRequestException('Brand logo is required');
    }

    return this.brandService.updateBrandLogo(params.id, logo, user);
  }

  @Get()
  async getBrands(@Query() data: GetPaginationDataDTO): Promise<BrandPage> {
    return this.brandService.getAllBrands(data);
  }

  @Delete('softDelete/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async softDeleteBrand(@GetUser() user: UserDocument, @Param() data: IdDto) {
    return this.brandService.softDeleteBrand(user, data);
  }

  @Delete('hardDelete/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async hardDeleteBrand(@GetUser() user: UserDocument, @Param() data: IdDto) {
    return this.brandService.hardDeleteBrand(user, data);
  }
}
