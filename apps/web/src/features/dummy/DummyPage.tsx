import { useState } from 'react';
import { APP_NAME } from '../../utils/helpers';

const TITLE = 'Merge vs rebase lab';

const SUBTITLE = 'Same changes, two ways to combine them. Watch the history.';

const CHECKLIST = [
  'Fetch before you start',
  'Change a line here and commit it',
  'Change the same line on GitHub',
  'Pull, and resolve the conflict',
  'Push the merged result',
  'Run the tests',
];

// Five clicks, then the counter wraps back to zero
const MAX_CLICKS = 5;

const nextCount = (count: number) => (count + 1) % (MAX_CLICKS + 1);

const labelFor = (count: number) =>
  count === MAX_CLICKS ? 'Full! Click to start over' : `Clicked ${count} of ${MAX_CLICKS}`;

// /dummy: public, no login needed. Only here to practise resolving git conflicts
export default function DummyPage() {
  const [count, setCount] = useState(0);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-10">
      <title>{`${TITLE} — ${APP_NAME}`}</title>
      <h1 className="font-display text-4xl font-bold tracking-tight text-white">{TITLE}</h1>
      <p className="text-neutral-400">{SUBTITLE}</p>
      <ol className="list-decimal space-y-2 pl-5 text-neutral-200">
        {CHECKLIST.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => setCount(nextCount(count))}
        className="rounded-full bg-sky-300 px-6 py-3 font-semibold text-ink-950"
      >
        {labelFor(count)}
      </button>
    </div>
  );
}
