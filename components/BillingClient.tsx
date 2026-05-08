'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { PricingCards } from '@/components/PricingCards';

type Profile = {
  plan: string;
  monthly_image_limit: number;
  stripe_customer_id?: string | null;
  subscription_status?: string | null;
};

const STATUS_LABELS: Record<string, string> = {
  active:    'Active',
  trialing:  'Trial',
  past_due:  'Past due',
  canceled:  'Canceled',
  paused:    'Paused',
};

export function BillingClient() {
  const searchParams   = useSearchParams();
  const checkoutStatus = searchParams.get('checkout');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage,   setUsage]   = useState<number>(0);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError,   setPortalError]   = useState('');

  async function load() {
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) { window.location.href = '/login'; return; }
    const { data: p } = await supabase.from('profiles').select('plan,monthly_image_limit,stripe_customer_id,subscription_status').single();
    setProfile(p as Profile);
    const month = new Date().toISOString().slice(0, 7);
    const { data: u } = await supabase.from('usage_monthly').select('images_used').eq('month', month).maybeSingle();
    setUsage(u?.images_used || 0);
  }

  useEffect(() => { load(); }, []);

  async function portal() {
    setPortalLoading(true);
    setPortalError('');
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    const res  = await fetch('/api/stripe/portal', { method: 'POST', headers: { authorization: `Bearer ${data.session.access_token}` } });
    const json = await res.json();
    setPortalLoading(false);
    if (res.ok) { window.location.href = json.url; return; }
    setPortalError(json.error || 'Unable to open billing portal.');
  }

  const limit = profile?.monthly_image_limit ?? 20;
  const pct   = Math.min(100, Math.round((usage / Math.max(1, limit)) * 100));
  const nearLimit = pct >= 80;

  return (
    <div className="space-y-10">

      {/* Header */}
      <div>
        <p className="eyebrow">Account</p>
        <h1 className="mt-2 text-4xl font-black tracking-[-0.06em]">Billing</h1>
      </div>

      {/* Success banner */}
      {checkoutStatus === 'success' && (
        <div className="border border-emerald-500/40 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-300">
          ✓ Checkout complete. Your plan may take a moment to update — refresh if needed.
        </div>
      )}

      {/* Current plan card */}
      {profile && (
        <div className="card space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow">Current plan</p>
              <p className="mt-2 text-3xl font-black capitalize tracking-[-0.05em]">{profile.plan}</p>
            </div>
            {profile.subscription_status && (
              <div className="badge">
                {STATUS_LABELS[profile.subscription_status] ?? profile.subscription_status}
              </div>
            )}
          </div>

          {/* Usage bar */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted">Credits used this month</span>
              <span className={nearLimit ? 'text-amber-300 font-bold' : 'text-paper'}>
                {usage} / {limit}
              </span>
            </div>
            <div className="h-2 overflow-hidden bg-line">
              <div
                className={`h-full transition-all duration-500 ${nearLimit ? 'bg-amber-400' : 'bg-emerald-400'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {nearLimit && (
              <p className="mt-2 text-xs text-amber-300">You&apos;ve used {pct}% of your monthly credits. Upgrade below for more.</p>
            )}
            <p className="mt-2 text-xs text-muted">
              1 uploaded source image = 1 credit. Output files in the ZIP do not consume extra credits.
            </p>
          </div>

          {/* Portal / billing actions */}
          {profile.stripe_customer_id ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <button
                className="btn-secondary"
                onClick={portal}
                disabled={portalLoading}
              >
                {portalLoading ? 'Opening…' : 'Manage billing & cancel'}
              </button>
              <p className="text-xs text-muted">Change plan, update payment method, or cancel — via Stripe.</p>
            </div>
          ) : (
            <div className="border-t border-line pt-4">
              <p className="text-sm text-muted">
                No payment method on file. Choose a plan below to subscribe.
              </p>
            </div>
          )}
          {portalError && <p className="text-sm text-red-300">{portalError}</p>}
        </div>
      )}

      {/* Upgrade / change plan */}
      <div>
        <p className="eyebrow mb-5">
          {profile?.plan === 'free' ? 'Upgrade your plan' : 'Change plan'}
        </p>
        <p className="mb-6 text-sm text-muted">
          To switch between paid plans, use <strong>Manage billing</strong> above. The plans below are for new subscriptions.
        </p>
        <PricingCards />
      </div>

      {/* Free tool callout */}
      <div className="border border-line p-5 text-sm">
        <p className="font-bold">Need to resize images right now?</p>
        <p className="mt-1 text-muted">The free image resizer at <Link href="/tools/resize" className="underline hover:text-paper">/tools/resize</Link> is available to everyone — no credits needed.</p>
      </div>
    </div>
  );
}
