'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { createBrowserSupabase } from '@/lib/supabase-browser';

// TODO: add new preset links here when added to lib/presets.ts.
// Each entry appears in the hover dropdown under "Presets".
const PRESET_NAV = [
  { href: '/presets/real-estate', label: 'Real Estate Listing Pack', desc: 'Listings, social, Google Business, email' },
  { href: '/presets/contractors', label: 'Before/After Proof Pack',  desc: 'Google, Facebook, Instagram, watermarked' },
  { href: '/presets/beauty',      label: 'Beauty Content Pack',       desc: 'Feed, story, gallery, disclaimer' },
];

export function Navbar() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    supabase.auth.getSession().then(({ data }) => setLoggedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setLoggedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  async function logout() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    window.location.href = '/';
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-xl">
      <div className="relative mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-5 py-4 md:px-8">

        {/* Left nav */}
        <nav className="hidden items-center gap-6 text-xs font-bold uppercase tracking-[0.2em] text-muted md:flex">
          <Link href="/pricing" className="hover:text-paper transition-colors">Pricing</Link>

          {/* Presets dropdown */}
          <div className="group relative">
            <button className="flex items-center gap-1 hover:text-paper transition-colors">
              Presets
              <svg className="h-3 w-3 transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {/* pt-3 acts as a hover bridge between button and panel */}
            <div className="absolute left-0 top-full hidden pt-3 group-hover:block">
              <div className="min-w-[260px] overflow-hidden rounded-xl border border-line bg-ink shadow-2xl">
                {PRESET_NAV.map(p => (
                  <Link
                    key={p.href}
                    href={p.href}
                    className="block border-b border-line/50 px-4 py-3 last:border-0 hover:bg-panel/60 transition-colors"
                  >
                    <p className="text-xs font-bold uppercase tracking-widest text-paper">{p.label}</p>
                    <p className="mt-0.5 text-[11px] font-normal normal-case tracking-normal text-slate-500">{p.desc}</p>
                  </Link>
                ))}
                <div className="border-t border-line/50 px-4 py-2">
                  <Link href="/app/request-preset" className="block text-[11px] font-normal normal-case tracking-normal text-emerald-400 hover:text-emerald-300 transition-colors">
                    + Request a custom preset
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <Link href="/tools/resize" className="text-emerald-400 hover:text-emerald-300 transition-colors">
            Free Resize
          </Link>
        </nav>

        {/* Logo */}
        <div className="flex justify-center">
          <Logo />
        </div>

        {/* Right nav */}
        <div className="flex items-center justify-end gap-2 md:gap-3">
          {loggedIn === null ? (
            <span className="h-8 w-24 animate-pulse rounded bg-panel" />
          ) : loggedIn ? (
            <>
              <Link className="hidden px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-paper transition-colors sm:inline-flex" href="/app/billing">Account</Link>
              <Link className="btn px-3 py-2 text-xs md:px-4" href="/app/upload">Dashboard</Link>
              <button onClick={logout} className="hidden px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-red-400 transition-colors sm:inline-flex">Logout</button>
            </>
          ) : (
            <>
              <Link className="hidden px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-paper transition-colors sm:inline-flex" href="/login">Login</Link>
              <Link className="btn px-3 py-2 text-xs md:px-4" href="/signup">Try free</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
