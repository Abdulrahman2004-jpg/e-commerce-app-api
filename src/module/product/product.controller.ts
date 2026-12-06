import {
  Body,
  Controller,
  Param,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Auth } from 'src/common/decorators/auth.decorator';
import { RoleEnum } from 'src/common/enum/user.enum';
import type { UserDocument } from 'src/DB/models/user.model';
import { GetUser } from 'src/common/decorators/user.decorator';
import { ProductService } from './product.service';
import { CreateProductDTO } from './dto/createProduct.dto';
import {
  PlacementProductDTO,
  UpdateProductInfoDTO,
} from './dto/updateProduct.dto';
import { IdDto } from 'src/common/DTO/id.dto';

@Controller('product')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Post('createProduct')
  @Auth({ access_role: [RoleEnum.admin] })
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'mainImage', maxCount: 1 },
      { name: 'subImages', maxCount: 5 },
    ]),
  )
  async createProduct(
    @Body() data: CreateProductDTO,
    @GetUser() user: UserDocument,
    @UploadedFiles()
    files: {
      mainImage: Express.Multer.File[];
      subImages: Express.Multer.File[];
    },
  ) {
    return await this.productService.createProduct(data, files, user);
  }

  @Patch('updateProductInfo/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async updateProductInfo(
    @Body() data: UpdateProductInfoDTO,
    @GetUser() user: UserDocument,
    @Param() params: IdDto,
  ) {
    const { id } = params;
    return await this.productService.updateProductInfo(data, id, user);
  }

  @Patch('placementProduct/:id')
  @Auth({ access_role: [RoleEnum.admin] })
  async placementProduct(
    @Body() data: PlacementProductDTO,
    @GetUser() user: UserDocument,
    @Param() params: IdDto,
  ) {
    const { id } = params;
    return await this.productService.placementProduct(data, id, user);
  }

  @Patch('addToWishList/:id')
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async addToWishList(@GetUser() user: UserDocument, @Param() params: IdDto) {
    const { id } = params;
    return await this.productService.addToWishList(id, user);
  }
}
