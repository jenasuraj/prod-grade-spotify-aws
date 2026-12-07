import { useState } from 'react';
import { APP_NAME } from '../../utils/helpers';

const TITLE = 'Git conflict lab';

const SUBTITLE = 'Two people edited this file at the same time. Now git needs a human.';

const STEPS = [
  'Change a line here and commit it',
  'Change the same line on GitHub',
  'Pull, and resolve the conflict',
  'Push the merged result',
  'Run the tests',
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
        className="rounded-full bg-sky-300 px-5 py-2 font-semibold text-ink-950"
      >
        Clicked {count} times
      </button>
    </div>
  );
}
