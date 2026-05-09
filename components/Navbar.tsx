'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createBrowserSupabase } from '@/lib/supabase-browser';

// ── Nav item config ─────────────────────────────────────────────────────────
type NavItem = { href: string; label: string; cta?: boolean };

// TODO: add new pack links here when added to lib/presets.ts.
const PACK_NAV = [
  { href: '/presets/real-estate', label: 'Real Estate Listing Pack', desc: 'Listings, social, Google Business, email' },
  { href: '/presets/contractors', label: 'Before/After Proof Pack',  desc: 'Google, Facebook, Instagram, watermarked' },
  { href: '/presets/beauty',      label: 'Beauty Content Pack',       desc: 'Feed, story, gallery, disclaimer' },
];

const APP_NAV: NavItem[] = [
  { href: '/app',          label: 'Dashboard' },
  { href: '/app/upload',   label: 'New pack' },
  { href: '/app/jobs',     label: 'History'  },
  { href: '/app/billing',  label: 'Billing'  },
];

const MARKETING_NAV: NavItem[] = [
  { href: '/pricing',      label: 'Pricing'      },
  { href: '/tools/resize', label: 'Free Resize'  },
];

// Treat /app as exact-match only; everything else is prefix-match.
function isActive(pathname: string, href: string) {
  if (href === '/app') return pathname === '/app';
  return pathname === href || pathname.startsWith(href + '/');
}

// ─────────────────────────────────────────────────────────────────────────────

export function Navbar() {
  const pathname = usePathname() || '/';
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    supabase.auth.getSession().then(({ data }) => setLoggedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setLoggedIn(!!session));
    return () => subscription.unsubscribe();
  }, []);

  // Auto-close mobile menu on route change
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  async function logout() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    window.location.href = '/';
  }

  const isAuthPage = pathname === '/login' || pathname === '/signup';
  const isAppArea  = pathname.startsWith('/app');

  // Logo link target: home from marketing pages, dashboard from inside the app
  const logoHref = isAppArea ? '/app' : '/';

  // Primary nav links (desktop left side + mobile menu list)
  const primaryLinks: NavItem[] = isAuthPage
    ? []
    : isAppArea
      ? APP_NAV
      : MARKETING_NAV;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-xl">
      <div className="relative mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 md:h-[72px] md:px-8">

        {/* LEFT — desktop primary nav (md+) / hamburger (mobile) */}
        <div className="flex items-center justify-start">
          {/* Mobile hamburger */}
          {!isAuthPage && (
            <button
              type="button"
              onClick={() => setMobileOpen(o => !o)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
              className="-ml-2 inline-flex h-10 w-10 cursor-pointer items-center justify-center text-paper md:hidden"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                {mobileOpen
                  ? <path strokeLinecap="round" d="M6 6l12 12M6 18L18 6" />
                  : <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          )}

          {/* Desktop left nav */}
          <nav className="hidden items-center gap-6 text-xs font-bold uppercase tracking-[0.2em] text-muted md:flex">
            {isAppArea
              ? primaryLinks.map(item => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`transition-colors ${isActive(pathname, item.href) ? 'text-paper' : 'hover:text-paper'}`}
                  >
                    {item.label}
                  </Link>
                ))
              : !isAuthPage && (
                <>
                  <Link
                    href="/pricing"
                    className={`transition-colors ${isActive(pathname, '/pricing') ? 'text-paper' : 'hover:text-paper'}`}
                  >
                    Pricing
                  </Link>

                  {/* Packs dropdown (desktop only) */}
                  <div className="group relative">
                    <button
                      type="button"
                      className={`flex cursor-pointer items-center gap-1 transition-colors ${pathname.startsWith('/presets') ? 'text-paper' : 'hover:text-paper'}`}
                    >
                      Packs
                      <svg className="h-3 w-3 transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    <div className="absolute left-0 top-full hidden pt-3 group-hover:block">
                      <div className="min-w-[280px] overflow-hidden border border-line bg-ink shadow-2xl">
                        {PACK_NAV.map(p => (
                          <Link
                            key={p.href}
                            href={p.href}
                            className="block border-b border-line/50 px-4 py-3 last:border-0 hover:bg-panel/60 transition-colors"
                          >
                            <p className="text-xs font-bold uppercase tracking-widest text-paper">{p.label}</p>
                            <p className="mt-0.5 text-[11px] font-normal normal-case tracking-normal text-slate-500">{p.desc}</p>
                          </Link>
                        ))}
                        {loggedIn && (
                          <div className="border-t border-line/50 px-4 py-2">
                            <Link href="/app/request-preset" className="block text-[11px] font-normal normal-case tracking-normal text-emerald-400 hover:text-emerald-300 transition-colors">
                              + Request a custom pack
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <Link
                    href="/tools/resize"
                    className={`transition-colors ${pathname.startsWith('/tools') ? 'text-paper' : 'text-emerald-400 hover:text-emerald-300'}`}
                  >
                    Free Resize
                  </Link>
                </>
              )
            }
          </nav>
        </div>

        {/* CENTER — Logo (always identical position) */}
        <Link href={logoHref} aria-label="Con-vrt home" className="group inline-flex items-center justify-center">
          <Image
            src="/convert-logo.png"
            alt="Con-vrt"
            width={240}
            height={96}
            priority
            className="h-14 w-auto transition duration-300 group-hover:opacity-80 md:h-16"
          />
        </Link>

        {/* RIGHT — auth-aware actions */}
        <div className="flex items-center justify-end gap-2 md:gap-3">
          {isAuthPage ? (
            <Link className="px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-paper transition-colors" href="/">
              ← Home
            </Link>
          ) : loggedIn === null ? (
            // Skeleton — same height as the eventual button so the bar doesn't jump
            <span className="h-9 w-28 animate-pulse rounded-none bg-line" />
          ) : loggedIn ? (
            isAppArea ? (
              <button
                type="button"
                onClick={logout}
                className="cursor-pointer px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-red-400 transition-colors"
              >
                Logout
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={logout}
                  className="hidden cursor-pointer px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-red-400 transition-colors sm:inline-flex"
                >
                  Logout
                </button>
                {/* Hidden on mobile — the hamburger menu already includes "Go to Dashboard →".
                    Showing both was creating a giant uppercase button that overflowed the navbar. */}
                <Link className="btn btn-sm hidden sm:inline-flex" href="/app">Dashboard →</Link>
              </>
            )
          ) : (
            <>
              <Link className="hidden px-3 py-2 text-xs font-bold uppercase tracking-[0.2em] text-muted hover:text-paper transition-colors sm:inline-flex" href="/login">Login</Link>
              <Link className="btn btn-sm" href="/signup">Try free</Link>
            </>
          )}
        </div>
      </div>

      {/* MOBILE MENU PANEL */}
      {mobileOpen && !isAuthPage && (
        <div className="border-t border-line bg-ink md:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-5 py-3 text-sm font-bold uppercase tracking-[0.18em]">
            {isAppArea
              ? APP_NAV.map(item => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`border-b border-line/50 py-3 last:border-0 transition-colors ${isActive(pathname, item.href) ? 'text-paper' : 'text-muted hover:text-paper'}`}
                  >
                    {item.label}
                  </Link>
                ))
              : (
                <>
                  <Link
                    href="/pricing"
                    className={`border-b border-line/50 py-3 transition-colors ${isActive(pathname, '/pricing') ? 'text-paper' : 'text-muted hover:text-paper'}`}
                  >
                    Pricing
                  </Link>
                  <div className="border-b border-line/50 py-3">
                    <p className="text-[11px] text-slate-500">Packs</p>
                    <div className="mt-2 flex flex-col gap-2 pl-2 normal-case tracking-normal text-paper">
                      {PACK_NAV.map(p => (
                        <Link key={p.href} href={p.href} className="text-sm font-normal text-muted hover:text-paper">
                          {p.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <Link
                    href="/tools/resize"
                    className={`border-b border-line/50 py-3 transition-colors ${pathname.startsWith('/tools') ? 'text-paper' : 'text-emerald-400 hover:text-emerald-300'}`}
                  >
                    Free Resize
                  </Link>
                </>
              )
            }

            {/* Mobile: include login/signup or logout depending on state */}
            {loggedIn === false && (
              <Link href="/login" className="border-b border-line/50 py-3 text-muted hover:text-paper transition-colors">
                Login
              </Link>
            )}
            {loggedIn && !isAppArea && (
              <Link href="/app" className="border-b border-line/50 py-3 text-paper transition-colors">
                Go to Dashboard →
              </Link>
            )}
            {loggedIn && (
              <button
                type="button"
                onClick={logout}
                className="cursor-pointer py-3 text-left text-muted hover:text-red-400 transition-colors"
              >
                Logout
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
