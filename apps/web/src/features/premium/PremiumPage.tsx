import { BadgeCheck, Crown } from 'lucide-react';
import FormMessage from '../../components/ui/FormMessage';
import { useAppSelector } from '../../store';
import { APP_NAME } from '../../utils/helpers';
import { usePremiumCheckout } from './usePremiumCheckout';

const PRICE = '₹99';

const BUTTON_LABEL = {
  idle: `Get Premium for ${PRICE}`,
  ordering: 'Starting checkout…',
  paying: 'Finish paying in the window…',
  verifying: 'Confirming your payment…',
};

// /premium: one payment through Razorpay turns Premium on for your account
export default function PremiumPage() {
  const premium = useAppSelector((s) => s.auth.user?.premium ?? false);
  const { step, error } = useAppSelector((s) => s.payments);
  const handleBuy = usePremiumCheckout();

  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <title>{`Premium — ${APP_NAME}`}</title>
      <div className="rounded-2xl bg-linear-to-br from-lime-300/20 via-emerald-500/10 to-transparent p-8 ring-1 ring-white/10">
        <Crown className="size-10 text-lime-300" />
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white">
          {APP_NAME} Premium
        </h1>
        {premium ? (
          <p className="mt-4 flex items-center gap-2 text-lg font-semibold text-lime-300">
            <BadgeCheck className="size-6" /> You have Premium
          </p>
        ) : (
          <>
            <p className="mt-3 text-neutral-300">
              <span className="text-3xl font-bold text-white">{PRICE}</span> · one-time payment
            </p>
            <p className="mt-2 text-sm text-neutral-400">More Premium benefits are on the way.</p>
            <button
              type="button"
              onClick={() => void handleBuy()}
              disabled={step !== 'idle'}
              className="mt-8 w-full rounded-full bg-lime-300 px-6 py-3 font-bold text-ink-950 transition hover:bg-lime-200 active:scale-[0.98] disabled:opacity-60"
            >
              {BUTTON_LABEL[step]}
            </button>
            <p className="mt-3 text-center text-xs text-neutral-500">
              Payments are handled by Razorpay. Your card and UPI details never reach us.
            </p>
            <div className="mt-4">
              <FormMessage message={error} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
