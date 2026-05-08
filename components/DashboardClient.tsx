'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type Profile = { plan: string; monthly_image_limit: number };

const NAV_ITEMS = [
  { href: '/app/upload',          label: 'Create image pack',  desc: 'Upload photos and generate a ZIP',       icon: '📦' },
  { href: '/app/jobs',            label: 'Job history',        desc: 'View completed and failed jobs',         icon: '📋' },
  { href: '/app/brand-kit',       label: 'Brand kit',          desc: 'Save business name, watermark, prefix',  icon: '🎨' },
  { href: '/app/billing',         label: 'Billing',            desc: 'Manage plan and usage',                  icon: '💳' },
  { href: '/app/request-preset',  label: 'Request a preset',   desc: 'Tell us what workflow you need',         icon: '✉️' },
];

async function logout() {
  const supabase = createBrowserSupabase();
  await supabase.auth.signOut();
  window.location.href = '/';
}

export function DashboardClient() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage, setUsage] = useState(0);

  useEffect(() => {
    async function load() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) { window.location.href = '/login'; return; }
      const { data: p } = await supabase.from('profiles').select('plan,monthly_image_limit').single();
      if (p) setProfile(p as Profile);
      const month = new Date().toISOString().slice(0, 7);
      const { data: u } = await supabase.from('usage_monthly').select('images_used').eq('month', month).maybeSingle();
      setUsage(u?.images_used || 0);
    }
    load();
  }, []);

  const limit = profile?.monthly_image_limit ?? 20;
  const pct = Math.min(100, Math.round((usage / limit) * 100));
  const nearLimit = pct >= 80;

  return (
    <main className="page-shell max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Platform</p>
          <h1 className="mt-3 text-4xl font-black tracking-[-0.06em]">Convert Dashboard</h1>
          <p className="mt-3 max-w-2xl text-muted">Upload once. Get every platform-ready image pack your business needs.</p>
        </div>
        <button onClick={logout} className="text-xs font-bold uppercase tracking-widest text-muted hover:text-red-400">Logout</button>
      </div>

      {profile && (
        <div className="mt-6 rounded-xl border border-line bg-panel/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-400">Current plan</p>
              <p className="text-lg font-bold capitalize">{profile.plan}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-400">Credits used this month</p>
              <p className={`text-lg font-bold ${nearLimit ? 'text-amber-300' : 'text-paper'}`}>{usage} / {limit}</p>
            </div>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-line">
            <div
              className={`h-full rounded-full transition-all ${nearLimit ? 'bg-amber-400' : 'bg-emerald-400'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          {nearLimit && (
            <p className="mt-2 text-xs text-amber-300">
              You&apos;ve used {pct}% of your monthly credits. <Link href="/app/billing" className="underline">Upgrade to get more.</Link>
            </p>
          )}
          {profile.plan === 'free' && !nearLimit && (
            <p className="mt-2 text-xs text-slate-500">
              Free plan includes 20 credits/month. <Link href="/app/billing" className="underline hover:text-paper">See paid plans.</Link>
            </p>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {NAV_ITEMS.map(item => (
          <Link key={item.href} href={item.href} className="card group flex flex-col gap-2 hover:border-paper/30 transition-colors">
            <span className="text-2xl">{item.icon}</span>
            <p className="font-bold group-hover:text-paper">{item.label}</p>
            <p className="text-sm text-slate-400">{item.desc}</p>
          </Link>
        ))}
      </div>

      <p className="mt-6 text-xs text-muted">1 uploaded source image = 1 credit. Generated output files do not consume additional credits.</p>
    </main>
  );
}
