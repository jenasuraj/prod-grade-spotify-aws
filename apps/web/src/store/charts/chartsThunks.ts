import { createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../lib/api';
import type { ChartName, ChartPage } from '../../types/chart';
import { getErrorMessage } from '../../utils/helpers';
import type { RootState } from '../index';

const thunk = createAsyncThunk.withTypes<{
  state: RootState;
  rejectValue: string;
}>();

// One thunk for all four charts: they share the same url shape and response
export const fetchChart = thunk(
  'charts/page',
  async ({ chart, page }: { chart: ChartName; page: number }, { rejectWithValue }) => {
    try {
      const { data } = await api.get<ChartPage>(`/charts/${chart}`, { params: { page } });
      return data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err));
    }
  },
  // The row's end can come into view again while a page is still on its way
  { condition: ({ chart }, { getState }) => !getState().charts[chart].loading },
);
