import '@testing-library/jest-dom';

// jsdom has no IntersectionObserver; a test that needs it to fire swaps in its own
window.IntersectionObserver ??= class {
  observe = () => undefined;
  unobserve = () => undefined;
  disconnect = () => undefined;
  takeRecords = () => [];
} as unknown as typeof IntersectionObserver;
