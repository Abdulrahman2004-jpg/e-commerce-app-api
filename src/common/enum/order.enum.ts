export enum OrderStatusEnum {
  pending = 'pending',
  sipped = 'sipped',
  delivered = 'delivered',
  canceled = 'canceled',
}

export enum PaymentStatusEnum {
  pending = 'pending',
  paid = 'paid',
  unPaid = 'unPaid',
  refunded = 'refunded',
}

export enum PaymentMethodEnum {
  cash = 'cash',
  card = 'card',
}
