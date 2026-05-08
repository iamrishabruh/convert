'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { PricingCards } from '@/components/PricingCards';

type Profile = { plan:string; monthly_image_limit:number; stripe_customer_id?:string|null; subscription_status?:string|null };
export function BillingClient(){
  const [profile,setProfile] = useState<Profile|null>(null);
  const [usage,setUsage] = useState<number>(0);
  async function load(){
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if(!data.session){ window.location.href='/login'; return; }
    const { data: p } = await supabase.from('profiles').select('plan,monthly_image_limit,stripe_customer_id,subscription_status').single();
    setProfile(p as Profile);
    const month = new Date().toISOString().slice(0,7);
    const { data: u } = await supabase.from('usage_monthly').select('images_used').eq('month',month).maybeSingle();
    setUsage(u?.images_used || 0);
  }
  useEffect(()=>{load();},[]);
  async function portal(){
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if(!data.session) return;
    const res = await fetch('/api/stripe/portal',{method:'POST',headers:{authorization:`Bearer ${data.session.access_token}`}});
    const json = await res.json();
    if(res.ok) window.location.href = json.url;
  }
  const pct = profile ? Math.min(100, Math.round((usage / Math.max(1, profile.monthly_image_limit)) * 100)) : 0;
  return <div className="space-y-8"><div className="card"><h1 className="text-3xl font-black">Billing</h1>{profile && <div className="mt-4 space-y-4"><div className="flex flex-wrap items-center gap-3"><p>Current plan: <b className="capitalize">{profile.plan}</b></p>{profile.subscription_status && <span className="rounded-full border border-line px-3 py-1 text-xs text-slate-300">Stripe: {profile.subscription_status}</span>}</div><div><div className="mb-2 flex justify-between text-sm text-slate-300"><span>Usage this month</span><span>{usage} / {profile.monthly_image_limit} images</span></div><div className="h-3 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-glow" style={{ width: `${pct}%` }} /></div><p className="mt-2 text-xs text-slate-400">1 uploaded image = 1 credit. Output files do not consume extra credits.</p></div><button className="btn-secondary mt-2" onClick={portal}>Manage billing</button></div>}</div><PricingCards /></div>;
}
