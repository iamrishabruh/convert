'use client';
import { useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export function RequestPresetClient(){
  const [form,setForm] = useState({ businessType:'', platforms:'', weeklyImageVolume:'', requestedOutputs:'', email:'' });
  const [msg,setMsg] = useState('');
  function update(k:string,v:string){ setForm(f=>({...f,[k]:v})); }
  async function submit(e:React.FormEvent){
    e.preventDefault(); setMsg('Submitting...');
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    const headers: Record<string,string> = {'content-type':'application/json'};
    if(data.session) headers.authorization = `Bearer ${data.session.access_token}`;
    const res = await fetch('/api/preset-requests',{method:'POST',headers,body:JSON.stringify(form)});
    const json = await res.json();
    setMsg(res.ok ? 'Request received. We review high-signal workflow requests for paid custom preset opportunities.' : json.error || 'Failed');
  }
  return <form className="card mx-auto max-w-2xl space-y-4" onSubmit={submit}><p className="text-sm font-semibold uppercase tracking-wide text-glow">Custom workflow intake</p><h1 className="text-3xl font-black">Request a preset</h1><p className="text-slate-300">Tell us the exact folders, sizes, and platforms your business needs. Strong requests help us prioritize new paid workflows.</p><input className="input" placeholder="Business type" value={form.businessType} onChange={e=>update('businessType',e.target.value)} required/><input className="input" placeholder="Platforms you post/upload to" value={form.platforms} onChange={e=>update('platforms',e.target.value)} required/><input className="input" placeholder="How many images per week?" value={form.weeklyImageVolume} onChange={e=>update('weeklyImageVolume',e.target.value)} /><textarea className="input min-h-32" placeholder="What outputs do you need? Include dimensions, folders, watermarks, filenames, or before/after layouts." value={form.requestedOutputs} onChange={e=>update('requestedOutputs',e.target.value)} required/><input className="input" placeholder="Email" type="email" value={form.email} onChange={e=>update('email',e.target.value)} required/><button className="btn">Submit workflow request</button>{msg && <p className="text-sm text-slate-300">{msg}</p>}</form>;
}
