import { useState } from 'react';
import { APP_NAME } from '../../utils/helpers';

const TITLE = 'Practice page';

const SUBTITLE = 'A public page for learning how git merges and conflicts work.';

const STEPS = [
  'Change a line here and commit it',
  'Change the same line on GitHub',
  'Pull, and resolve the conflict',
];

// /dummy: public, no login needed. Only here to practise resolving git conflicts
export default function DummyPage() {
  const [count, setCount] = useState(0);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-10">
      <title>{`${TITLE} — ${APP_NAME}`}</title>
      <h1 className="font-display text-4xl font-bold tracking-tight text-white">{TITLE}</h1>
      <p className="text-neutral-400">{SUBTITLE}</p>
      <ol className="list-decimal space-y-2 pl-5 text-neutral-200">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => setCount(count + 1)}
        className="rounded-full bg-lime-300 px-5 py-2 font-semibold text-ink-950"
      >
        Clicked {count} times
      </button>
    </div>
  );
}
