// POST /api/payments/orders: what the Razorpay popup opens with
export interface PremiumOrder {
  orderId: string;
  amount: number; // paise: 9900 = ₹99
  currency: string;
  keyId: string; // public; the secret never leaves the api
}

// POST /api/payments/verify: the popup's proof, checked by the api against Razorpay's signature
export interface PaymentProof {
  orderId: string;
  paymentId: string;
  signature: string;
}

// What Razorpay's checkout.js puts on window; only the parts used here
export interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string };
  theme: { color: string };
  handler: (response: RazorpaySuccess) => void;
  modal: { ondismiss: () => void };
}

export interface RazorpayCheckout {
  open: () => void;
  on: (
    event: 'payment.failed',
    handler: (response: { error: { description: string } }) => void,
  ) => void;
}

export type RazorpayConstructor = new (options: RazorpayOptions) => RazorpayCheckout;
