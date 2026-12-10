import type { RazorpayConstructor } from '../types/payment';

// Razorpay's own popup: card and UPI details are typed into it, so they never reach our api
const CHECKOUT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let loading: Promise<RazorpayConstructor> | undefined;

/** Adds Razorpay's checkout script on first use; later calls reuse it */
export const loadRazorpay = () => {
  loading ??= new Promise<RazorpayConstructor>((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const script = document.createElement('script');
    script.src = CHECKOUT_URL;
    script.onload = () =>
      window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay did not load'));
    script.onerror = () => reject(new Error('Razorpay did not load'));
    document.body.append(script);
  }).catch((err: unknown) => {
    // A blocked or failed load can be retried on the next click
    loading = undefined;
    throw err;
  });
  return loading;
};
