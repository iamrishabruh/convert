'use client';
import { useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setMessage('');
    const supabase = createBrowserSupabase();
    const fn = mode === 'login' ? supabase.auth.signInWithPassword : supabase.auth.signUp;
    const { error } = await fn.call(supabase.auth, { email, password });
    setLoading(false);
    if (error) return setMessage(error.message);
    window.location.href = '/app/upload';
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4">
      <p className="eyebrow">{mode === 'login' ? 'Welcome back' : 'Start free'}</p>
      <h1 className="text-3xl font-black tracking-[-0.06em]">{mode === 'login' ? 'Login' : 'Create account'}</h1>
      <input className="input" placeholder="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
      <input className="input" placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
      <button className="btn w-full" disabled={loading}>{loading ? 'Working...' : mode === 'login' ? 'Login' : 'Sign up'}</button>
      {message && <p className="text-sm text-red-200">{message}</p>}
    </form>
  );
}
