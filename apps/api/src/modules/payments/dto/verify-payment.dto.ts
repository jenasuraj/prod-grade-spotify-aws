import { IsNotEmpty, IsString } from 'class-validator';

// POST /api/payments/verify: what the Razorpay popup hands the browser after a payment
export class VerifyPaymentDto {
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @IsString()
  @IsNotEmpty()
  paymentId: string;

  @IsString()
  @IsNotEmpty()
  signature: string;
}
