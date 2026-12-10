import { loadRazorpay } from '../../lib/razorpay';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  checkoutClosed,
  checkoutUnavailable,
  paymentFailed,
} from '../../store/payments/paymentsSlice';
import { createPremiumOrder, verifyPremiumPayment } from '../../store/payments/paymentsThunks';
import { APP_NAME } from '../../utils/helpers';

const THEME_COLOR = '#bef264'; // lime-300, the app's accent

/** Order from our api → Razorpay's popup → the popup's proof back to our api to verify */
export const usePremiumCheckout = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return async () => {
    if (!user) return;
    const result = await dispatch(createPremiumOrder());
    if (!createPremiumOrder.fulfilled.match(result)) return;
    const { orderId, amount, currency, keyId } = result.payload;
    const Razorpay = await loadRazorpay().catch(() => null);
    if (!Razorpay)
      return void dispatch(checkoutUnavailable("Couldn't load the payment window. Try again."));
    const checkout = new Razorpay({
      key: keyId,
      order_id: orderId,
      amount,
      currency,
      name: APP_NAME,
      description: 'Premium',
      prefill: { name: user.name, email: user.email },
      theme: { color: THEME_COLOR },
      handler: ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) =>
        void dispatch(
          verifyPremiumPayment({
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            signature: razorpay_signature,
          }),
        ),
      modal: { ondismiss: () => dispatch(checkoutClosed()) },
    });
    checkout.on('payment.failed', ({ error }) => dispatch(paymentFailed(error.description)));
    checkout.open();
  };
};
