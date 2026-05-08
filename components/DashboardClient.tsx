'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type Profile = { plan: string; monthly_image_limit: number };

// TODO: add new preset links here when added to lib/presets.ts
const SECONDARY_ITEMS = [
  { href: '/app/jobs',           label: 'Job history',       desc: 'Download completed ZIPs, view errors',  icon: '📋' },
  { href: '/app/brand-kit',      label: 'Brand kit',         desc: 'Save watermark, name, filename prefix', icon: '🎨' },
  { href: '/app/billing',        label: 'Billing & plan',    desc: 'Upgrade, manage, view usage',            icon: '💳' },
  { href: '/app/request-preset', label: 'Request a preset',  desc: 'Tell us the workflow you need',          icon: '✉️' },
  { href: '/tools/resize',       label: 'Free image resizer', desc: 'Resize any image — no account needed',  icon: '↔️' },
];

async function logout() {
  const supabase = createBrowserSupabase();
  await supabase.auth.signOut();
  window.location.href = '/';
}

export function DashboardClient() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage, setUsage] = useState(0);
  const [email, setEmail] = useState('');

  useEffect(() => {
    async function load() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) { window.location.href = '/login'; return; }
      setEmail(data.session.user.email || '');
      const { data: p } = await supabase.from('profiles').select('plan,monthly_image_limit').single();
      if (p) setProfile(p as Profile);
      const month = new Date().toISOString().slice(0, 7);
      const { data: u } = await supabase.from('usage_monthly').select('images_used').eq('month', month).maybeSingle();
      setUsage(u?.images_used || 0);
    }
    load();
  }, []);

  const limit    = profile?.monthly_image_limit ?? 20;
  const pct      = Math.min(100, Math.round((usage / limit) * 100));
  const nearLimit = pct >= 80;
  const remaining = Math.max(0, limit - usage);

  return (
    <main className="page-shell max-w-5xl">

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="mt-2 text-4xl font-black tracking-[-0.06em]">Convert</h1>
          {email && <p className="mt-1 text-sm text-muted">{email}</p>}
        </div>
        <button onClick={logout} className="text-xs font-bold uppercase tracking-widest text-muted hover:text-red-400 transition-colors">
          Logout
        </button>
      </div>

      {/* Primary action */}
      <div className="mt-8 border border-line bg-paper/5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-lg font-black tracking-[-0.03em]">Ready to generate?</p>
            <p className="mt-1 text-sm text-muted">
              {profile
                ? nearLimit
                  ? `${remaining} credit${remaining !== 1 ? 's' : ''} left this month — consider upgrading.`
                  : `${remaining} of ${limit} credits remaining this month.`
                : 'Loading usage…'}
            </p>
          </div>
          <Link href="/app/upload" className="btn whitespace-nowrap">
            Create image pack →
          </Link>
        </div>

        {profile && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-muted mb-1.5">
              <span className="uppercase tracking-widest">{profile.plan} plan</span>
              <span>{usage} / {limit} credits used</span>
            </div>
            <div className="h-1.5 w-full bg-line overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${nearLimit ? 'bg-amber-400' : 'bg-emerald-400'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {nearLimit && (
              <p className="mt-2 text-xs text-amber-300">
                {pct}% used. <Link href="/app/billing" className="underline">Upgrade for more credits →</Link>
              </p>
            )}
            {profile.plan === 'free' && !nearLimit && (
              <p className="mt-2 text-xs text-muted">
                Free plan: 20 credits/month. <Link href="/app/billing" className="underline hover:text-paper">See paid plans →</Link>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Secondary nav */}
      <div className="mt-6">
        <p className="eyebrow mb-3">More tools</p>
        <div className="grid gap-px border border-line sm:grid-cols-2 md:grid-cols-3">
          {SECONDARY_ITEMS.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-start gap-3 bg-panel/40 p-4 hover:bg-panel transition-colors"
            >
              <span className="mt-0.5 text-xl">{item.icon}</span>
              <div>
                <p className="text-sm font-bold group-hover:text-paper transition-colors">{item.label}</p>
                <p className="mt-0.5 text-xs text-muted">{item.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <p className="mt-6 text-xs text-muted">
        1 uploaded source image = 1 credit regardless of how many output files are generated.
      </p>
    </main>
  );
}
