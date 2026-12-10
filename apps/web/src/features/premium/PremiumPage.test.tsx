import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { Provider } from 'react-redux';
import { api } from '../../lib/api';
import { makeStore } from '../../store';
import { validateSession } from '../../store/auth/authThunks';
import type { ValidateResponse } from '../../types/auth';
import type { RazorpayOptions } from '../../types/payment';
import PremiumPage from './PremiumPage';

const session = (premium: boolean): ValidateResponse => ({
  authenticated: true,
  user: { id: 1, name: 'suraj', email: 'suraj@example.com', premium },
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
});

const order = { orderId: 'order_1', amount: 9900, currency: 'INR', keyId: 'rzp_test_key' };

// Stands in for Razorpay's checkout.js: remembers the options it was opened with
let popup: { options: RazorpayOptions; open: jest.Mock; on: jest.Mock } | undefined;

const renderPage = (premium = false) => {
  const store = makeStore();
  store.dispatch(validateSession.pending('id'));
  store.dispatch(validateSession.fulfilled(session(premium), 'id'));
  render(
    <Provider store={store}>
      <PremiumPage />
    </Provider>,
  );
  return store;
};

describe('PremiumPage', () => {
  beforeEach(() => {
    popup = undefined;
    window.Razorpay = jest.fn((options: RazorpayOptions) => {
      popup = { options, open: jest.fn(), on: jest.fn() };
      return popup;
    }) as unknown as typeof window.Razorpay;
  });

  afterEach(() => jest.restoreAllMocks());

  it('pays through the Razorpay popup, verifies with the api, then shows Premium', async () => {
    const post = jest
      .spyOn(api, 'post')
      .mockResolvedValueOnce({ data: order })
      .mockResolvedValueOnce({ data: { premium: true } });
    const store = renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Get Premium for ₹99' }));
    expect(post).toHaveBeenCalledWith('/payments/orders');
    expect(popup?.open).toHaveBeenCalled();
    expect(popup?.options).toMatchObject({
      key: 'rzp_test_key',
      order_id: 'order_1',
      amount: 9900,
      prefill: { name: 'suraj', email: 'suraj@example.com' },
    });
    expect(screen.getByRole('button', { name: 'Finish paying in the window…' })).toBeDisabled();
    await act(async () => {
      popup?.options.handler({
        razorpay_order_id: 'order_1',
        razorpay_payment_id: 'pay_1',
        razorpay_signature: 'sig',
      });
      await Promise.resolve();
    });
    expect(post).toHaveBeenLastCalledWith('/payments/verify', {
      orderId: 'order_1',
      paymentId: 'pay_1',
      signature: 'sig',
    });
    expect(await screen.findByText('You have Premium')).toBeInTheDocument();
    expect(store.getState().auth.user?.premium).toBe(true);
  });

  it('closing the popup without paying lets you try again', async () => {
    jest.spyOn(api, 'post').mockResolvedValue({ data: order });
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Get Premium for ₹99' }));
    act(() => popup?.options.modal.ondismiss());
    expect(screen.getByRole('button', { name: 'Get Premium for ₹99' })).toBeEnabled();
  });

  it("the api's refusal is shown, and no popup opens", async () => {
    const refusal = new AxiosError('Conflict', '409', undefined, undefined, {
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { message: 'You already have Premium' },
    });
    jest.spyOn(api, 'post').mockRejectedValue(refusal);
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Get Premium for ₹99' }));
    expect(await screen.findByText('You already have Premium')).toBeInTheDocument();
    expect(popup).toBeUndefined();
  });

  it('someone with Premium sees it instead of the buy button', () => {
    renderPage(true);
    expect(screen.getByText('You have Premium')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Get Premium/ })).not.toBeInTheDocument();
  });
});
