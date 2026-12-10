import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import { RazorpayService } from './razorpay.service.js';

const SECRET = 'test-secret';

// What Razorpay itself sends: HMAC-SHA256 of "order|payment" with the key secret
const signed = (orderId: string, paymentId: string, secret = SECRET) =>
  createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

describe('RazorpayService', () => {
  const env: Record<string, string> = {
    RAZORPAY_KEY_ID: 'rzp_test_key',
    RAZORPAY_KEY_SECRET: SECRET,
  };
  const razorpay = new RazorpayService({
    getOrThrow: (name: string) => env[name],
  } as unknown as ConfigService);

  it('accepts the signature Razorpay makes for this order and payment', () => {
    expect(razorpay.isGenuinePayment('order_1', 'pay_1', signed('order_1', 'pay_1'))).toBe(true);
  });

  it('rejects a signature for another payment, from another secret, or made up', () => {
    const real = signed('order_1', 'pay_1');
    expect(razorpay.isGenuinePayment('order_1', 'pay_2', real)).toBe(false);
    expect(razorpay.isGenuinePayment('order_1', 'pay_1', signed('order_1', 'pay_1', 'other'))).toBe(
      false,
    );
    expect(razorpay.isGenuinePayment('order_1', 'pay_1', 'not-a-signature')).toBe(false);
  });

  it('the key id it hands out for the browser is the public one', () => {
    expect(razorpay.keyId).toBe('rzp_test_key');
  });
});
