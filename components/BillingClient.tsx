'use client';
import { useEffect, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { PricingCards } from '@/components/PricingCards';

type Profile = { plan:string; monthly_image_limit:number; stripe_customer_id?:string|null };
export function BillingClient(){
  const [profile,setProfile] = useState<Profile|null>(null);
  const [usage,setUsage] = useState<number>(0);
  async function load(){
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if(!data.session){ window.location.href='/login'; return; }
    const { data: p } = await supabase.from('profiles').select('plan,monthly_image_limit,stripe_customer_id').single();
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
  return <div className="space-y-8"><div className="card"><h1 className="text-3xl font-black">Billing</h1>{profile && <div className="mt-4"><p>Current plan: <b>{profile.plan}</b></p><p className="text-slate-300">Usage this month: {usage} / {profile.monthly_image_limit} images</p><button className="btn-secondary mt-5" onClick={portal}>Manage billing</button></div>}</div><PricingCards /></div>;
}
