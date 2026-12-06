import { Injectable, BadRequestException } from '@nestjs/common';
import CartRepository from 'src/DB/repositories/cart.repository';
import ProductRepository from 'src/DB/repositories/product.repository';
import { AddToCartDTO } from './dto/addToCart.dto';
import { UserDocument } from 'src/DB/models/user.model';
import { Types } from 'mongoose';
import { UpdateQuantityDTO } from './dto/updateQuantity.dto';

@Injectable()
export class CartService {
  constructor(
    private readonly cartRepo: CartRepository,
    private readonly productRepo: ProductRepository,
  ) {}

  async addToCart(data: AddToCartDTO, user: UserDocument) {
    const { productId, quantity } = data;

    const product = await this.productRepo.findById({ id: productId });

    if (!product) {
      throw new BadRequestException('product not exist');
    }

    if (product.stock < quantity) {
      throw new BadRequestException('quantity out of stock');
    }

    let cart = await this.cartRepo.findOne({ filter: { createdBy: user._id } });
    if (!cart) {
      cart = await this.cartRepo.create({
        createdBy: user._id,
        products: [
          {
            productId: product._id,
            quantity,
            finalPrice: product.afterDiscountPrice,
          },
        ],
      });
      return cart;
    }

    const productExist = cart?.products.find(
      (product) =>
        (product.productId instanceof Types.ObjectId
          ? product.productId
          : product.productId._id
        ).toString() === productId.toString(),
    );
    if (productExist) {
      throw new BadRequestException('product already exist in your cart');
    }

    cart.products.push({
      productId: product._id,
      quantity,
      finalPrice: product.afterDiscountPrice,
    });
    await cart.save();

    return cart;
  }

  async removeItemFromCart(productId: Types.ObjectId, user: UserDocument) {
    const product = await this.productRepo.findById({ id: productId });

    if (!product) {
      throw new BadRequestException('product not exist');
    }

    const cart = await this.cartRepo.findOne({
      filter: {
        createdBy: user._id,
        'products.productId': new Types.ObjectId(productId),
      },
    });
    if (!cart) {
      throw new BadRequestException(
        "cart not exist or don't hold this product",
      );
    }

    cart.products = cart?.products.filter(
      (product) =>
        (product.productId instanceof Types.ObjectId
          ? product.productId
          : product.productId._id
        ).toString() != productId.toString(),
    );
    await cart.save();
    return cart;
  }

  async updateQuantity(data: UpdateQuantityDTO, user: UserDocument) {
    const { productId, quantity } = data;

    const product = await this.productRepo.findById({ id: productId });

    if (!product) {
      throw new BadRequestException('product not exist');
    }

    if (product.stock < quantity) {
      throw new BadRequestException('quantity out of stock');
    }

    const cart = await this.cartRepo.findOne({
      filter: {
        createdBy: user._id,
        'products.productId': new Types.ObjectId(productId),
      },
    });
    if (!cart) {
      throw new BadRequestException('cart not exist');
    }

    const productIndex = cart?.products.findIndex(
      (product) =>
        (product.productId instanceof Types.ObjectId
          ? product.productId
          : product.productId._id
        ).toString() === productId.toString(),
    );

    if (productIndex !== -1) {
      cart.products[productIndex].quantity = quantity;
    }
    cart.markModified('products');
    await cart.save();
    return cart;
  }

  async getUserCart(user: UserDocument) {
    const cart = await this.cartRepo.findOne({
      filter: {
        createdBy: user._id,
      },
      options: {
        populate: {
          path: 'products.productId',
          select: 'name description mainImage afterDiscountPrice',
        },
      },
    });
    if (!cart) {
      throw new BadRequestException("user doesn't have a cart yet");
    }
    return cart;
  }

  async deleteCart(user: UserDocument) {
    const cart = await this.cartRepo.findOneAndDelete({
      filter: {
        createdBy: user._id,
      },
    });
    if (!cart) {
      throw new BadRequestException("user doesn't have a cart yet");
    }
    return cart;
  }
}
