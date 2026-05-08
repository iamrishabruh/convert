'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { createBrowserSupabase } from '@/lib/supabase-browser';

export function Navbar() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setLoggedIn(!!data.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(!!session);
    });
    return () => subscription.unsubscribe();
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-xl">
      <div className="relative mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-5 py-4 md:px-8">
        <nav className="hidden items-center gap-6 text-xs font-bold uppercase tracking-[0.2em] text-muted md:flex">
          <Link href="/pricing">Pricing</Link>
          <Link href="/presets/real-estate">Real Estate</Link>
          <Link href="/presets/contractors">Contractors</Link>
          <Link href="/presets/beauty">Beauty</Link>
        </nav>
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="flex items-center justify-end gap-2 md:gap-3">
          {loggedIn === null ? (
            <span className="h-8 w-24 animate-pulse rounded bg-panel" />
          ) : loggedIn ? (
            <>
              <Link className="hidden px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-paper sm:inline-flex" href="/app/billing">Account</Link>
              <Link className="btn px-3 py-2 text-xs md:px-4" href="/app/upload">Dashboard</Link>
            </>
          ) : (
            <>
              <Link className="hidden px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-paper sm:inline-flex" href="/login">Login</Link>
              <Link className="btn px-3 py-2 text-xs md:px-4" href="/signup">Try free</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
