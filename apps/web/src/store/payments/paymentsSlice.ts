import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import { createPremiumOrder, verifyPremiumPayment } from './paymentsThunks';

// ordering: asking the api for an order. paying: Razorpay's popup is open. verifying: the api
// is checking the popup's proof
type CheckoutStep = 'idle' | 'ordering' | 'paying' | 'verifying';

interface PaymentsState {
  step: CheckoutStep;
  error: string;
}

const initialState: PaymentsState = { step: 'idle', error: '' };

const paymentsSlice = createSlice({
  name: 'payments',
  initialState,
  reducers: {
    // The popup was closed without paying
    checkoutClosed: (state) => {
      if (state.step === 'paying') state.step = 'idle';
    },
    // A failed attempt inside the popup (e.g. a declined card); the popup stays open to retry
    paymentFailed: (state, { payload }: PayloadAction<string>) => {
      state.error = payload;
    },
    checkoutUnavailable: (state, { payload }: PayloadAction<string>) => {
      state.step = 'idle';
      state.error = payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createPremiumOrder.pending, (state) => {
        state.step = 'ordering';
        state.error = '';
      })
      .addCase(createPremiumOrder.fulfilled, (state) => {
        state.step = 'paying';
      })
      .addCase(verifyPremiumPayment.pending, (state) => {
        state.step = 'verifying';
        state.error = '';
      })
      .addCase(verifyPremiumPayment.fulfilled, (state) => {
        state.step = 'idle';
      })
      .addMatcher(
        isAnyOf(createPremiumOrder.rejected, verifyPremiumPayment.rejected),
        (state, { payload }) => {
          state.step = 'idle';
          state.error = payload ?? 'Something went wrong';
        },
      )
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, logoutUser.rejected, sessionExpired),
        () => initialState,
      );
  },
});

export const { checkoutClosed, paymentFailed, checkoutUnavailable } = paymentsSlice.actions;
export default paymentsSlice.reducer;
