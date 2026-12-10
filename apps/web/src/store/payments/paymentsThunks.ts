import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { PaymentProof, PremiumOrder } from '../../types/payment';
import { getErrorMessage } from '../../utils/helpers';
import type { RootState } from '../index';

const thunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: string;
}>();

// The api sets the price; the browser only asks for Premium
export const createPremiumOrder = thunk(
  'payments/createOrder',
  async (_: void, { rejectWithValue }) => {
    try {
      const { data } = await api.post<PremiumOrder>('/payments/orders');
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);

export const verifyPremiumPayment = thunk(
  'payments/verify',
  async (proof: PaymentProof, { rejectWithValue }) => {
    try {
      const { data } = await api.post<{ premium: boolean }>('/payments/verify', proof);
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
);
