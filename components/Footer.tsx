'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { createBrowserSupabase } from '@/lib/supabase-browser';

const YEAR = new Date().getFullYear();

export function Footer() {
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
    <footer className="border-t border-line bg-ink mt-auto">
      <div className="mx-auto max-w-7xl px-5 pt-12 pb-6 md:px-8">

        {/* Top row */}
        <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
          {/* Brand */}
          <div>
            <Logo size="nav" />
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted">
              Upload once. Get every platform-ready image pack your business needs — real estate, contracting, beauty, and more.
            </p>
          </div>

          {/* Packs */}
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-paper">Packs</p>
            <ul className="space-y-2 text-sm text-muted">
              <li><Link href="/presets/real-estate" className="hover:text-paper transition-colors">Real Estate Listing</Link></li>
              <li><Link href="/presets/contractors" className="hover:text-paper transition-colors">Before / After Proof</Link></li>
              <li><Link href="/presets/beauty"      className="hover:text-paper transition-colors">Beauty Content</Link></li>
            </ul>
          </div>

          {/* Tools */}
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-paper">Free Tools</p>
            <ul className="space-y-2 text-sm text-muted">
              <li><Link href="/tools/resize"                        className="hover:text-paper transition-colors">Image Resizer</Link></li>
              <li><Link href="/tools/jpg-to-webp"                   className="hover:text-paper transition-colors">JPG → WebP</Link></li>
              <li><Link href="/tools/heic-to-jpg"                   className="hover:text-paper transition-colors">HEIC → JPG</Link></li>
              <li><Link href="/tools/instagram-square-cropper"      className="hover:text-paper transition-colors">Instagram Cropper</Link></li>
              <li><Link href="/tools"                               className="hover:text-paper transition-colors font-bold">All free tools →</Link></li>
              <li className="pt-2"><Link href="/pricing"            className="hover:text-paper transition-colors">Pricing</Link></li>
              {loggedIn && (
                <li><Link href="/app/request-preset" className="hover:text-paper transition-colors">Request a Pack</Link></li>
              )}
            </ul>
          </div>

          {/* Account — auth-aware */}
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-paper">Account</p>
            {loggedIn === null ? (
              <div className="h-24" />
            ) : loggedIn ? (
              <ul className="space-y-2 text-sm text-muted">
                <li><Link href="/app"         className="hover:text-paper transition-colors">Dashboard</Link></li>
                <li><Link href="/app/upload"  className="hover:text-paper transition-colors">New pack</Link></li>
                <li><Link href="/app/jobs"    className="hover:text-paper transition-colors">Job history</Link></li>
                <li><Link href="/app/billing" className="hover:text-paper transition-colors">Billing</Link></li>
                <li>
                  <button
                    type="button"
                    onClick={logout}
                    className="cursor-pointer text-left text-muted transition-colors hover:text-red-400"
                  >
                    Logout
                  </button>
                </li>
              </ul>
            ) : (
              <ul className="space-y-2 text-sm text-muted">
                <li><Link href="/signup" className="hover:text-paper transition-colors">Sign up free</Link></li>
                <li><Link href="/login"  className="hover:text-paper transition-colors">Log in</Link></li>
                <li><Link href="/pricing" className="hover:text-paper transition-colors">View pricing</Link></li>
              </ul>
            )}
          </div>
        </div>

        {/* Bottom bar — single home for legal links */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted sm:flex-row">
          <p>© {YEAR} Con-vrt. All rights reserved.</p>
          <div className="flex gap-5">
            <Link href="/legal/terms"   className="hover:text-paper transition-colors">Terms of Service</Link>
            <Link href="/legal/privacy" className="hover:text-paper transition-colors">Privacy Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
