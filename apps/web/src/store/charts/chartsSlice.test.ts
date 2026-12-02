import type { ChartPage } from '../../types/chart';
import { makeStore } from '../index';
import { fetchChart } from './chartsThunks';

const artist = (name: string) => ({ name, displayName: null, avatarUrl: null, followers: 1 });

const loaded = (page: number, payload: ChartPage, chart: 'artists' | 'genre' = 'artists') =>
  fetchChart.fulfilled(payload, 'id', { chart, page });

describe('charts slice', () => {
  it('a later page adds to the row, page 1 starts it over', () => {
    const store = makeStore();
    store.dispatch(loaded(1, { items: [artist('a')], nextPage: 2 }));
    store.dispatch(loaded(2, { items: [artist('b')], nextPage: null }));
    expect(store.getState().charts.artists.items.map(({ name }) => name)).toEqual(['a', 'b']);
    expect(store.getState().charts.artists.nextPage).toBeNull();
    store.dispatch(loaded(1, { items: [artist('c')], nextPage: 2 }));
    expect(store.getState().charts.artists.items.map(({ name }) => name)).toEqual(['c']);
  });

  it('the genre chart remembers which genre it is', () => {
    const store = makeStore();
    store.dispatch(loaded(1, { genre: 'Rock', items: [], nextPage: null }, 'genre'));
    expect(store.getState().charts.genre.name).toBe('Rock');
  });

  it('does not ask for a page while one is still loading', () => {
    const store = makeStore();
    store.dispatch(fetchChart.pending('id', { chart: 'songs', page: 1 }));
    const result = store.dispatch(fetchChart({ chart: 'songs', page: 2 }));
    expect(result.arg).toEqual({ chart: 'songs', page: 2 });
    return result.then((action) => expect(action.meta.condition).toBe(true));
  });
});
