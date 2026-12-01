import { render } from '@testing-library/react';
import PlaylistCover from './PlaylistCover';

const covers = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `s${i}`, imageUrl: `https://img/${i}` }));

const renderCover = (count: number) =>
  render(<PlaylistCover id="p" covers={covers(count)} className="size-12" />).container
    .firstElementChild!;

describe('PlaylistCover', () => {
  it('an empty playlist gets a gradient with a music icon', () => {
    const cover = renderCover(0);
    expect(cover.querySelector('img')).toBeNull();
    expect(cover.querySelector('svg')).not.toBeNull();
  });

  it('shows 1 cover full size, 2 side by side, 3 with the first tall, and 4 as a 2x2 grid', () => {
    expect(renderCover(1)).toHaveClass('grid-cols-1');
    expect(renderCover(2)).toHaveClass('grid-cols-2');
    const three = renderCover(3);
    expect(three).toHaveClass('grid-cols-2', 'grid-rows-2');
    expect(three.firstElementChild).toHaveClass('row-span-2');
    const four = renderCover(4);
    expect(four.querySelectorAll('img')).toHaveLength(4);
    expect(four.firstElementChild).not.toHaveClass('row-span-2');
  });

  it('a song without artwork gets its gradient tile', () => {
    const { container } = render(
      <PlaylistCover id="p" covers={[{ id: 'a', imageUrl: null }, ...covers(1)]} />,
    );
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });
});
