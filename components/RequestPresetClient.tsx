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
    setMsg(res.ok ? 'Request received. I can turn strong requests into paid custom presets.' : json.error || 'Failed');
  }
  return <form className="card mx-auto max-w-2xl space-y-4" onSubmit={submit}><h1 className="text-3xl font-black">Request a preset</h1><input className="input" placeholder="Business type" value={form.businessType} onChange={e=>update('businessType',e.target.value)} required/><input className="input" placeholder="Platforms you post/upload to" value={form.platforms} onChange={e=>update('platforms',e.target.value)} required/><input className="input" placeholder="How many images per week?" value={form.weeklyImageVolume} onChange={e=>update('weeklyImageVolume',e.target.value)} /><textarea className="input min-h-32" placeholder="What outputs do you need?" value={form.requestedOutputs} onChange={e=>update('requestedOutputs',e.target.value)} required/><input className="input" placeholder="Email" type="email" value={form.email} onChange={e=>update('email',e.target.value)} required/><button className="btn">Submit request</button>{msg && <p className="text-sm text-slate-300">{msg}</p>}</form>;
}
