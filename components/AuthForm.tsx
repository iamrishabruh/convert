'use client';
import { useState } from 'react';
import Link from 'next/link';
import { createBrowserSupabase } from '@/lib/supabase-browser';
import { getAttribution, clearAttribution } from '@/lib/ref-tracking';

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

    // Pull any attribution captured on previous page visits so we can attach
    // it to the new user's metadata (visible later in Supabase auth.users.raw_user_meta_data).
    const attribution = getAttribution();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: attribution ? { attribution } : undefined,
      }
    });
    setLoading(false);
    if (error) { setMessage(error.message); return; }

    // Don't leak attribution to a future user on the same browser
    clearAttribution();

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
    <div className="mx-auto max-w-md space-y-5">
      {mode === 'signup' && (
        <div className="grid grid-cols-3 gap-px border border-line text-center text-xs">
          {[['20', 'free credits/mo'], ['7', 'files per upload'], ['1', 'ZIP download']].map(([n, l]) => (
            <div key={l} className="bg-panel/40 py-3">
              <p className="text-lg font-black">{n}</p>
              <p className="text-muted uppercase tracking-wider">{l}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="card space-y-4">
        <div>
          <p className="eyebrow">{mode === 'login' ? 'Welcome back' : 'Start free'}</p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.06em]">
            {mode === 'login' ? 'Login' : 'Create account'}
          </h1>
          {mode === 'signup' && (
            <p className="mt-1 text-sm text-muted">No credit card required.</p>
          )}
        </div>

        <input className="input" placeholder="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input className="input" placeholder="Password (min 6 chars)" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
        <button className="btn w-full" disabled={loading}>
          {loading ? 'Working…' : mode === 'login' ? 'Login' : 'Sign up — it\'s free'}
        </button>
        {message && <p className="text-sm text-red-200">{message}</p>}
        <p className="text-center text-sm text-muted">
          {mode === 'login' ? (
            <>No account? <Link href="/signup" className="underline hover:text-paper">Sign up free</Link></>
          ) : (
            <>Already have an account? <Link href="/login" className="underline hover:text-paper">Login</Link></>
          )}
        </p>
      </form>
    </div>
  );
}
