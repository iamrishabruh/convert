import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { USE_CASE_PAGES } from '@/lib/seo-data';

export function generateStaticParams() {
  return USE_CASE_PAGES.map(p => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = USE_CASE_PAGES.find(p => p.slug === slug);
  if (!page) return { title: 'Not found · Con-vrt' };
  return {
    title:       `${page.platform} Image Sizes 2026 — Cheatsheet · Con-vrt`,
    description: `Every recommended ${page.platform} image size for 2026 — feed, story, cover, profile, link previews. Plus a free tool to resize any photo to the right dimensions.`,
    alternates:  { canonical: `/use-cases/${page.slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = USE_CASE_PAGES.find(p => p.slug === slug);
  if (!page) notFound();

  return (
    <main className="mx-auto max-w-4xl px-5 py-16 md:px-8 md:py-24">
      <p className="eyebrow">Cheatsheet</p>
      <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] md:text-5xl">
        {page.platform} image sizes (2026)
      </h1>
      <p className="mt-5 text-lg leading-7 text-muted">{page.intro}</p>

      <section className="mt-10 border border-line">
        {page.sizes.map((row, i) => (
          <div key={row.label} className={`grid grid-cols-[1fr_auto] gap-4 p-4 ${i > 0 ? 'border-t border-line' : ''}`}>
            <div>
              <p className="font-bold">{row.label}</p>
              {row.note && <p className="mt-1 text-xs leading-6 text-muted">{row.note}</p>}
            </div>
            <p className="font-mono text-sm font-bold text-paper">{row.size}</p>
          </div>
        ))}
      </section>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        <Link href={page.toolHref} className="card group block transition-transform hover:-translate-y-0.5">
          <p className="eyebrow">Free tool</p>
          <p className="mt-2 text-xl font-black">{page.toolLabel}</p>
          <p className="mt-2 text-sm text-muted">Resize any photo to the right {page.platform} size in one click. No signup.</p>
          <p className="mt-4 text-xs font-bold uppercase tracking-widest">Open tool →</p>
        </Link>
        <Link href="/signup" className="card group block transition-transform hover:-translate-y-0.5 border border-paper/30 bg-paper/5">
          <p className="eyebrow">Or do it for many photos</p>
          <p className="mt-2 text-xl font-black">Get every {page.platform} size from one upload</p>
          <p className="mt-2 text-sm text-muted">Con-vrt generates Instagram, Facebook, Google Business, MLS, and watermarked versions of every photo in a single ZIP.</p>
          <p className="mt-4 text-xs font-bold uppercase tracking-widest">Try Con-vrt free →</p>
        </Link>
      </section>

      <section className="mt-16 border-t border-line pt-8 text-sm text-muted">
        <p>
          These dimensions are confirmed against {page.platform}&rsquo;s 2026 published specs. Sizes change occasionally — bookmark this page or follow Con-vrt for updates.
        </p>
      </section>
    </main>
  );
}
