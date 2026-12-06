import { OrderService } from './order.service';
import { RoleEnum } from 'src/common/enum/user.enum';
import { Body, Controller, Param, Post } from '@nestjs/common';
import { Auth } from 'src/common/decorators/auth.decorator';
import type { UserDocument } from 'src/DB/models/user.model';
import { GetUser } from 'src/common/decorators/user.decorator';
import { IdDto } from 'src/common/DTO/id.dto';
import { CreateOrderDTO } from './dto/createOrder.dto';
import type { OrderPaymentWebhookPayload } from './order.service';

@Controller('order')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post('createOrder')
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async createOrder(
    @Body() data: CreateOrderDTO,
    @GetUser() user: UserDocument,
  ) {
    return await this.orderService.createOrder(data, user);
  }

  @Post('payWithStripe/:id')
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async payWithStripe(@Param() params: IdDto, @GetUser() user: UserDocument) {
    return await this.orderService.payWithStripe(params.id, user);
  }

  @Post('refund/:id')
  @Auth({ access_role: [RoleEnum.user, RoleEnum.admin] })
  async refundOrder(@Param() params: IdDto, @GetUser() user: UserDocument) {
    return await this.orderService.refundOrder(params.id, user);
  }

  @Post('webhook')
  async webhook(@Body() data: OrderPaymentWebhookPayload) {
    return await this.orderService.webhook(data);
  }
}
