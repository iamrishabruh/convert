'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabaseBrowser';

export default function LoginPage() {
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login'|'signup'>('login');
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg('Working...');
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/app/upload` } });
    if (result.error) setMsg(result.error.message);
    else if (mode === 'signup') setMsg('Check your email to confirm your account, then log in.');
    else window.location.href = '/app/upload';
  }
  return <main className="container section" style={{ maxWidth: 520 }}><h1>{mode === 'login' ? 'Log in' : 'Create account'}</h1><form className="card" onSubmit={submit}><div className="field"><label>Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></div><div className="field"><label>Password</label><input type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} /></div><button className="btn full">{mode === 'login' ? 'Log in' : 'Sign up'}</button>{msg && <p>{msg}</p>}<button type="button" className="btn secondary full" onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'Need an account? Sign up':'Have an account? Log in'}</button></form></main>
}
