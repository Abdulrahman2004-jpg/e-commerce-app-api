import {
  Body,
  Controller,
  Param,
  Patch,
  Post,
  Get,
  Delete,
} from '@nestjs/common';
import { Auth } from 'src/common/decorators/auth.decorator';
import { RoleEnum } from 'src/common/enum/user.enum';
import { AddToCartDTO } from './dto/addToCart.dto';
import type { UserDocument } from 'src/DB/models/user.model';
import { GetUser } from 'src/common/decorators/user.decorator';
import { CartService } from './cart.service';
import { IdDto } from 'src/common/DTO/id.dto';
import { UpdateQuantityDTO } from './dto/updateQuantity.dto';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post('addToCart')
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async addToCart(@Body() data: AddToCartDTO, @GetUser() user: UserDocument) {
    return await this.cartService.addToCart(data, user);
  }

  @Get()
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async getUserCart(@GetUser() user: UserDocument) {
    return await this.cartService.getUserCart(user);
  }

  @Patch('updateQuantity')
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async updateQuantity(
    @Body() data: UpdateQuantityDTO,
    @GetUser() user: UserDocument,
  ) {
    return await this.cartService.updateQuantity(data, user);
  }

  @Delete('removeFromCart/:id')
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async removeFromCart(@Param() params: IdDto, @GetUser() user: UserDocument) {
    return await this.cartService.removeItemFromCart(params.id, user);
  }

  @Delete()
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async deleteCart(@GetUser() user: UserDocument) {
    return await this.cartService.deleteCart(user);
  }
}
