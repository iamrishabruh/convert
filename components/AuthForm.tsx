'use client';
import { useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    const supabase = createBrowserSupabase();

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) {
        setMessage(error.message === 'Email not confirmed'
          ? 'Please confirm your email before logging in. Check your inbox.'
          : error.message);
        return;
      }
      window.location.href = '/app/upload';
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`
      }
    });
    setLoading(false);
    if (error) { setMessage(error.message); return; }

    if (!data.session) {
      setEmailSent(true);
      return;
    }
    window.location.href = '/app/upload';
  }

  if (emailSent) {
    return (
      <div className="card mx-auto max-w-md space-y-4 text-center">
        <div className="text-4xl">✉️</div>
        <h1 className="text-2xl font-black">Check your inbox</h1>
        <p className="text-slate-300">We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account and get started.</p>
        <p className="text-sm text-slate-400">Didn&apos;t get it? Check your spam folder, or <button className="underline" onClick={() => setEmailSent(false)}>try again</button>.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4">
      <p className="eyebrow">{mode === 'login' ? 'Welcome back' : 'Start free'}</p>
      <h1 className="text-3xl font-black tracking-[-0.06em]">{mode === 'login' ? 'Login' : 'Create account'}</h1>
      <input className="input" placeholder="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
      <input className="input" placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
      <button className="btn w-full" disabled={loading}>{loading ? 'Working...' : mode === 'login' ? 'Login' : 'Sign up'}</button>
      {message && <p className="text-sm text-red-200">{message}</p>}
      <p className="text-center text-sm text-slate-400">
        {mode === 'login' ? (
          <>No account? <Link href="/signup" className="underline hover:text-paper">Sign up free</Link></>
        ) : (
          <>Already have an account? <Link href="/login" className="underline hover:text-paper">Login</Link></>
        )}
      </p>
    </form>
  );
}
