'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

type Profile = { plan: string; monthly_image_limit: number };

export function DashboardClient() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage, setUsage] = useState(0);

  useEffect(() => {
    async function load() {
      const supabase = createBrowserSupabase();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const { data: p } = await supabase.from('profiles').select('plan,monthly_image_limit').single();
      if (p) setProfile(p as Profile);
      const month = new Date().toISOString().slice(0, 7);
      const { data: u } = await supabase.from('usage_monthly').select('images_used').eq('month', month).maybeSingle();
      setUsage(u?.images_used || 0);
    }
    load();
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black">Convert Dashboard</h1>
          <p className="mt-3 max-w-2xl text-slate-300">Convert turns one upload into preset folders for listings, social, Google Business, email, watermarked assets, and before/after proof packs.</p>
        </div>
        {profile && <div className="rounded-full border border-line px-4 py-2 text-sm">Plan: <b className="capitalize">{profile.plan}</b> · {usage}/{profile.monthly_image_limit} credits</div>}
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <Link href="/app/upload" className="card">Create image pack</Link>
        <Link href="/app/jobs" className="card">View jobs</Link>
        <Link href="/app/brand-kit" className="card">Brand kit</Link>
        <Link href="/app/billing" className="card">Billing</Link>
      </div>
      <div className="mt-6 rounded-xl border border-line bg-card/70 p-4 text-sm text-slate-300">1 uploaded source image = 1 credit. Generated output files do not consume additional credits.</div>
    </main>
  );
}
