import { useState } from 'react';
import { Check, Crown, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { AppRoute } from '../types';

export function SubscriptionsPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, token, isAuthenticated } = useAuth();
  const [gatewayMessage, setGatewayMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleUpgrade = async () => {
    if (!isAuthenticated || !token) {
      onNavigate('signup');
      return;
    }
    setBusy(true);
    setGatewayMessage(null);
    try {
      const res = await apiFetch<{ configured: boolean; status?: string }>('/api/subscriptions/prepare-checkout', {
        method: 'POST',
        token,
      });
      if (res.configured) {
        setGatewayMessage('Payment gateway connected and ready for checkout session creation.');
      }
    } catch (err) {
      setGatewayMessage(
        err instanceof Error
          ? err.message
          : 'Live billing gateway is not configured yet.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">MUSIQ Memberships</h1>
        <p className="text-sm text-zinc-500 dark:text-[#A1A1AA] mt-1">
          Choose the listening tier that fits your studio and daily listening needs.
        </p>
      </div>

      {gatewayMessage && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{gatewayMessage}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Free Tier */}
        <div className="rounded-2xl border border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#121212] p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA]">For Everyday Listeners</p>
              <h2 className="text-2xl font-bold text-zinc-900 dark:text-white mt-1">MUSIQ Free</h2>
              <div className="text-3xl font-extrabold font-mono-nums text-zinc-900 dark:text-white mt-3">$0 / month</div>
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> Full public catalogue streaming</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> Unlimited local device playback</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> Custom playlists & favourites</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> 5-band Web Audio equalizer</li>
            </ul>
          </div>
          <div className="pt-4 border-t border-zinc-200 dark:border-[#292929]">
            <span className="text-xs font-semibold text-zinc-500 dark:text-[#A1A1AA]">
              {user?.subscriptionTier === 'free' || !user ? 'Current Active Plan' : 'Included Base Tier'}
            </span>
          </div>
        </div>

        {/* Premium Tier */}
        <div className="rounded-2xl border border-[var(--musiq-accent)] bg-white dark:bg-[#121212] p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-zinc-600 dark:text-[var(--musiq-accent)]">For Audiophiles & Supporters</p>
              <Crown className="w-5 h-5 text-[var(--musiq-accent)]" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">MUSIQ Premium</h2>
              <div className="text-3xl font-extrabold font-mono-nums text-zinc-900 dark:text-white mt-3">$9.99 / month</div>
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> Lossless studio master streaming</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> Authorized offline downloads (Android & PWA)</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> Enhanced personalized discovery mixes</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[var(--musiq-accent)]" /> Direct independent artist support</li>
            </ul>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleUpgrade}
            className="w-full py-3 rounded-xl bg-[var(--musiq-accent)] text-[#090909] font-semibold text-sm"
          >
            {busy ? 'Checking billing gateway...' : user?.subscriptionTier === 'premium' ? 'Active Premium Plan' : 'Upgrade to Premium'}
          </button>
        </div>
      </div>
    </div>
  );
}
