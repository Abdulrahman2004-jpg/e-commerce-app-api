import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import CouponRepository from 'src/DB/repositories/coupon.repository';
import OrderRepository from 'src/DB/repositories/order.repository';
import UserRepository from 'src/DB/repositories/user.repository';
import { CreateOrderDTO } from './dto/createOrder.dto';
import { UserDocument } from 'src/DB/models/user.model';
import CartRepository from 'src/DB/repositories/cart.repository';
import ProductRepository from 'src/DB/repositories/product.repository';
import {
  PaymentMethodEnum,
  PaymentStatusEnum,
} from 'src/common/enum/order.enum';
import { StripeService } from 'src/common/services/paymentService/stripe.service';
import type { CouponDocument } from 'src/DB/models/coupon.model';
import type { ProductDocument } from 'src/DB/models/product.model';

export interface OrderPaymentWebhookPayload {
  data: {
    object: {
      metadata: {
        orderId: string;
      };
      payment_intent: string;
    };
  };
}

function getProductId(
  productId: Types.ObjectId | ProductDocument,
): Types.ObjectId {
  return productId instanceof Types.ObjectId ? productId : productId._id;
}

@Injectable()
export class OrderService {
  constructor(
    private readonly orderRepo: OrderRepository,
    private readonly productRepo: ProductRepository,
    private readonly couponRepo: CouponRepository,
    private readonly cartRepo: CartRepository,
    private readonly userRepo: UserRepository,
    private readonly stripeService: StripeService,

    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  async createOrder(data: CreateOrderDTO, user: UserDocument) {
    const { address, couponCode, paymentMethod, phone } = data;

    let coupon: CouponDocument | null = null;
    if (couponCode) {
      coupon = await this.couponRepo.findOne({
        filter: {
          code: couponCode.toLowerCase(),
          usedBy: { $nin: [user._id] },
        },
      });
      if (!coupon) {
        throw new BadRequestException('coupon not exist or used');
      }
    }

    const cart = await this.cartRepo.findOne({
      filter: { createdBy: user._id },
    });
    if (!cart || !cart.products.length) {
      throw new BadRequestException('cart not found');
    }

    const selectedCoupon = coupon;
    for (const product of cart.products) {
      const productId = getProductId(product.productId);
      const validProduct = await this.productRepo.findOne({
        filter: {
          _id: productId,
          stock: { $gte: product.quantity },
        },
      });
      if (!validProduct) {
        throw new BadRequestException(
          `product ${productId.toString()} out of stock`,
        );
      }
    }

    const session = await this.connection.startSession();
    session.startTransaction();
    try {
      const order = await this.orderRepo.create(
        {
          user: user._id,
          address,
          phone,
          cart: cart._id,
          coupon: couponCode ? selectedCoupon?._id : undefined,
          totalPrice: couponCode
            ? cart.subTotal -
              cart.subTotal * ((selectedCoupon?.amount ?? 0) / 100)
            : cart.subTotal,
          paymentMethod,
          paymentStatus:
            paymentMethod == PaymentMethodEnum.cash
              ? PaymentStatusEnum.paid
              : PaymentStatusEnum.pending,
        },
        {
          session,
        },
      );

      if (!order) {
        throw new HttpException(
          'failed to create order',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }

      for (const product of cart.products) {
        const productId = getProductId(product.productId);
        const updatedProduct = await this.productRepo.findOneAndUpdate({
          filter: {
            _id: productId,
            stock: { $gte: product.quantity },
          },
          updateData: {
            $inc: {
              stock: -product.quantity,
            },
          },
          options: {
            session,
          },
        });
        if (!updatedProduct) {
          throw new BadRequestException(
            `product ${productId.toString()} out of stock`,
          );
        }
      }

      if (couponCode) {
        coupon = await this.couponRepo.findOneAndUpdate({
          filter: {
            code: couponCode.toLowerCase(),
          },
          updateData: {
            $push: {
              usedBy: user._id,
            },
          },
          options: {
            session,
          },
        });
        if (!coupon) {
          throw new BadRequestException('coupon not exist or used');
        }
      }
      if (order.paymentMethod == PaymentMethodEnum.cash) {
        cart.products = [];
        await cart.save({ session });
      }
      await session.commitTransaction();
      return order;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async payWithStripe(orderId: Types.ObjectId, user: UserDocument) {
    const order = await this.orderRepo.findOne({
      filter: {
        _id: orderId,
        paymentMethod: PaymentMethodEnum.card,
        paymentStatus: PaymentStatusEnum.pending,
      },
      options: {
        populate: [
          {
            path: 'cart',
            populate: [{ path: 'products.productId' }],
          },
          { path: 'coupon' },
        ],
      },
    });

    if (!order) {
      throw new BadRequestException('order not exist');
    }

    if (order.cart instanceof Types.ObjectId) {
      throw new BadRequestException('order cart not populated');
    }

    let stripeCoupon: Awaited<
      ReturnType<StripeService['createCoupon']>
    > | null = null;
    if (order.coupon && !(order.coupon instanceof Types.ObjectId)) {
      stripeCoupon = await this.stripeService.createCoupon(order.coupon.amount);
    }

    const session = await this.stripeService.createCheckoutSession({
      customer_email: user.email,
      metadata: {
        orderId: order._id.toString(),
      },
      line_items: order.cart.products.map((product) => {
        if (product.productId instanceof Types.ObjectId) {
          throw new BadRequestException('order product not populated');
        }
        const populatedProduct = product.productId;
        return {
          price_data: {
            currency: 'USD',
            product_data: {
              name: populatedProduct.name,
              images: [populatedProduct.mainImage],
            },
            unit_amount: Math.round(product.finalPrice * 100),
          },
          quantity: product.quantity,
        };
      }),
      ...(stripeCoupon && { discounts: [{ coupon: stripeCoupon.id }] }),
    });

    return session.url;
  }

  // to check if the payment process with card is done
  async webhook(data: OrderPaymentWebhookPayload) {
    const orderId = data.data.object.metadata.orderId;
    const paymentIntent = data.data.object.payment_intent;

    const order = await this.orderRepo.findOneAndUpdate({
      filter: {
        _id: orderId,
      },
      updateData: {
        paymentStatus: PaymentStatusEnum.paid,
        orderInfo: {
          paidAt: new Date(),
        },
        paymentIntent,
      },
    });

    return order;
  }

  async refundOrder(orderId: Types.ObjectId, user: UserDocument) {
    const order = await this.orderRepo.findOne({
      filter: {
        _id: orderId,
        paymentStatus: PaymentStatusEnum.paid,
      },
      options: {
        populate: [
          {
            path: 'cart',
            populate: [{ path: 'products.productId' }],
          },
        ],
      },
    });

    if (!order) {
      throw new BadRequestException('order not exist');
    }

    try {
      await this.stripeService.createRefund(order.paymentIntent);
    } catch (error) {
      console.error('stripe refund failed:', error);
      throw new BadRequestException('failed to refund payment ');
    }

    const orderInfo = order.orderInfo as {
      toObject(): Record<string, unknown>;
    };
    const updatedOrder = await this.orderRepo.findOneAndUpdate({
      filter: {
        _id: orderId,
        paymentStatus: PaymentStatusEnum.paid,
      },
      updateData: {
        paymentStatus: PaymentStatusEnum.refunded,
        orderInfo: {
          ...orderInfo.toObject(),
          refundedAt: new Date(),
          refundedBy: user._id,
        },
      },
    });

    if (!updatedOrder) {
      throw new BadRequestException('order not exist or already refunded');
    }

    return updatedOrder;
  }
}
