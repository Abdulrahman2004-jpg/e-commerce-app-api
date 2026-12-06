import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

@Injectable()
export class StripeService {
  private stripe: Stripe;

  constructor(private readonly configService: ConfigService) {
    this.stripe = new Stripe(
      this.configService.get<string>('stripe.stripeSecretKet')!,
    );
  }

  async createCheckoutSession({
    customer_email,
    metadata,
    line_items,
    discounts,
  }: {
    customer_email: string;
    metadata?: Stripe.MetadataParam;
    line_items?: Stripe.Checkout.SessionCreateParams.LineItem[];
    discounts?: Stripe.Checkout.SessionCreateParams.Discount[];
  }): Promise<Stripe.Response<Stripe.Checkout.Session>> {
    const session = await this.stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      customer_email,
      metadata,
      line_items,
      discounts,
      success_url: 'http://localhost:3001/order/success',
      cancel_url: 'http://localhost:3001/order/cancel',
    });

    return session;
  }

  async createCoupon(
    percent_off: number,
  ): Promise<Stripe.Response<Stripe.Coupon>> {
    const coupon = await this.stripe.coupons.create({
      duration: 'once',
      percent_off,
    });

    return coupon;
  }

  async createRefund(
    payment_intent: string,
  ): Promise<Stripe.Response<Stripe.Refund>> {
    const refund = await this.stripe.refunds.create({
      payment_intent,
      reason: 'requested_by_customer',
    });

    return refund;
  }
}
