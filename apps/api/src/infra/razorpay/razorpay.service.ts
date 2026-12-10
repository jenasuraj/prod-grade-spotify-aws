import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';

// The Razorpay client, plus the one check only the key secret can do. rzp_test_ keys move no
// real money; going live is only swapping the two env values
@Injectable()
export class RazorpayService extends Razorpay {
  readonly keyId: string;
  private readonly keySecret: string;

  constructor(config: ConfigService) {
    const keyId = config.getOrThrow<string>('RAZORPAY_KEY_ID');
    const keySecret = config.getOrThrow<string>('RAZORPAY_KEY_SECRET');
    super({ key_id: keyId, key_secret: keySecret });
    this.keyId = keyId;
    this.keySecret = keySecret;
  }

  /** True only if Razorpay signed this order + payment pair, i.e. the browser didn't make it up */
  isGenuinePayment(orderId: string, paymentId: string, signature: string) {
    const expected = createHmac('sha256', this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    // Constant-time compare, so the response time doesn't leak how much of a guess was right
    return (
      expected.length === signature.length &&
      timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
    );
  }
}
