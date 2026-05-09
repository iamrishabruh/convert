import type { Metadata } from 'next';
import Link from 'next/link';
import { ALL_FREE_TOOLS } from '@/lib/free-tools';

export const metadata: Metadata = {
  title: 'Free Image Tools — Resize, Convert, Crop · Con-vrt',
  description: 'A growing collection of free image tools — resize, convert, and crop photos for Instagram, Facebook, Google Business, and the web. No signup required.',
  alternates: { canonical: '/tools' },
};

export default function ToolsIndexPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16 md:px-8 md:py-24">
      <header className="text-center">
        <p className="eyebrow">Free tools</p>
        <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] md:text-5xl">
          Free image tools, no signup.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted">
          Built by Con-vrt. Use any of these for free, then sign up if you ever need to process a whole batch at once.
        </p>
      </header>

      <section className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_FREE_TOOLS.map(t => (
          <Link
            key={t.slug}
            href={`/tools/${t.slug}`}
            className="card group flex flex-col justify-between transition-transform hover:-translate-y-0.5"
          >
            <div>
              <p className="text-xl font-black tracking-[-0.03em]">{t.name}</p>
              <p className="mt-2 text-sm text-muted">{t.short}</p>
            </div>
            <p className="mt-6 text-xs font-bold uppercase tracking-widest text-paper transition-colors group-hover:text-paper">
              Open tool →
            </p>
          </Link>
        ))}
      </section>

      <section className="mt-16 border-t border-line pt-10 text-center">
        <h2 className="text-2xl font-black tracking-[-0.04em]">Need to process many photos at once?</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-muted">
          Con-vrt turns one upload into a ZIP of 6–7 platform-ready images — Instagram, Facebook, Google Business, MLS, watermarked, and more. Free 20 credits/month.
        </p>
        <Link href="/signup" className="btn mt-6 inline-flex">Try Con-vrt free →</Link>
      </section>
    </main>
  );
}
