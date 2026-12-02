import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import type { ChartItem, ChartItems, ChartName } from '../../types/chart';
import { sessionExpired } from '../auth/authSlice';
import { logoutUser } from '../auth/authThunks';
import { fetchChart } from './chartsThunks';

interface Chart<T> {
  items: T[];
  nextPage: number | null; // null once the last page is in
  loading: boolean;
  error: string;
}

type ChartsState = { [K in ChartName]: Chart<ChartItems[K]> } & { genre: { name: string | null } };

const empty = () => ({ items: [], nextPage: 1, loading: false, error: '' });

const initialState: ChartsState = {
  songs: empty(),
  genre: { ...empty(), name: null },
  playlists: empty(),
  artists: empty(),
};

const chartsSlice = createSlice({
  name: 'charts',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchChart.pending, (state, { meta }) => {
        state[meta.arg.chart].loading = true;
        state[meta.arg.chart].error = '';
      })
      // Page 1 starts the row over (fresh urls on every visit), later pages add to it
      .addCase(fetchChart.fulfilled, (state, { payload, meta: { arg } }) => {
        const chart: Chart<ChartItem> = state[arg.chart];
        chart.items = arg.page === 1 ? payload.items : [...chart.items, ...payload.items];
        chart.nextPage = payload.nextPage;
        chart.loading = false;
        if (arg.chart === 'genre') state.genre.name = payload.genre ?? null;
      })
      .addCase(fetchChart.rejected, (state, { payload, meta }) => {
        state[meta.arg.chart].loading = false;
        state[meta.arg.chart].error = payload ?? 'Something went wrong';
      })
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, logoutUser.rejected, sessionExpired),
        () => initialState,
      );
  },
});

export default chartsSlice.reducer;
