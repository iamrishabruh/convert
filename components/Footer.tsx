import Link from 'next/link';
import { Logo } from '@/components/Logo';

const YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="border-t border-line bg-ink mt-auto">
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">

        {/* Top row */}
        <div className="grid gap-12 md:grid-cols-[2fr_1fr_1fr_1fr]">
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
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-paper">Tools</p>
            <ul className="space-y-2 text-sm text-muted">
              <li><Link href="/tools/resize" className="hover:text-paper transition-colors">Free Image Resizer</Link></li>
              <li><Link href="/pricing"      className="hover:text-paper transition-colors">Pricing</Link></li>
              <li><Link href="/app/request-preset" className="hover:text-paper transition-colors">Request a Pack</Link></li>
            </ul>
          </div>

          {/* Account / Legal */}
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-paper">Account</p>
            <ul className="space-y-2 text-sm text-muted">
              <li><Link href="/signup"          className="hover:text-paper transition-colors">Sign up free</Link></li>
              <li><Link href="/login"           className="hover:text-paper transition-colors">Log in</Link></li>
              <li><Link href="/app/billing"     className="hover:text-paper transition-colors">Billing</Link></li>
              <li><Link href="/legal/terms"     className="hover:text-paper transition-colors">Terms of Service</Link></li>
              <li><Link href="/legal/privacy"   className="hover:text-paper transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-line pt-8 text-xs text-muted sm:flex-row">
          <p>© {YEAR} Con-vrt. All rights reserved.</p>
          <div className="flex gap-5">
            <Link href="/legal/terms"   className="hover:text-paper transition-colors">Terms</Link>
            <Link href="/legal/privacy" className="hover:text-paper transition-colors">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
