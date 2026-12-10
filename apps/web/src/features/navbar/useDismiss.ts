import { useEffect, type RefObject } from 'react';

/** While open, a click outside ref or the Escape key closes it, like any dropdown */
export const useDismiss = (
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  close: () => void,
) => {
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const handleKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [ref, open, close]);
};
