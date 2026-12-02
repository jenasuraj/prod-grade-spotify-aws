import { ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

const ARROW =
  'grid size-8 place-items-center rounded-full bg-black/40 text-neutral-300 transition hover:bg-black/70 hover:text-white';

interface ChartRowProps {
  title: string;
  eyebrow?: string; // small label above the title
  loading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  children: ReactNode; // the cards
}

// A titled row of cards that scrolls sideways and loads the next page as its end comes into view
export default function ChartRow({
  title,
  eyebrow,
  loading,
  hasMore,
  onLoadMore,
  children,
}: ChartRowProps) {
  const row = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  // Set up again after each page: on a wide screen the end can still be in view, so it keeps loading
  useEffect(() => {
    if (!end.current || !hasMore || loading) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onLoadMore();
      },
      { root: row.current, rootMargin: '0px 300px 0px 0px' },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [hasMore, loading, onLoadMore]);
  const scroll = (direction: 1 | -1) =>
    row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section aria-label={title} className="px-6 pt-8">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-xs font-semibold tracking-wider text-lime-300 uppercase">
              {eyebrow}
            </p>
          )}
          <h2 className="truncate font-display text-2xl font-bold tracking-tight text-white">
            {title}
          </h2>
        </div>
        <div className="hidden shrink-0 gap-2 sm:flex">
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label="Scroll back"
            className={ARROW}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label="Scroll on" className={ARROW}>
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      <div ref={row} className="no-scrollbar -mx-3 mt-4 flex overflow-x-auto">
        {children}
        <div ref={end} className="grid w-16 shrink-0 place-items-center">
          {loading && (
            <LoaderCircle
              role="status"
              aria-label="Loading more"
              className="size-5 animate-spin text-neutral-500"
            />
          )}
        </div>
      </div>
    </section>
  );
}
