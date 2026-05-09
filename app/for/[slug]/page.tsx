import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { FOR_PAGES } from '@/lib/seo-data';

const VERTICAL_COPY: Record<string, { who: string; pains: string[]; outcome: string }> = {
  realtors: {
    who:    'real-estate agents and brokerages',
    pains:  [
      'Resizing every listing photo to MLS, Zillow, Instagram, Facebook, and Google Business by hand',
      'Sending agents huge HEIC photos that fail to upload',
      'Watermarking listing photos one at a time in Photoshop or Canva',
    ],
    outcome: 'Spend 5 minutes per listing instead of 45. One ZIP per upload, every platform covered.',
  },
  contractors: {
    who:    'contractors, cleaners, landscapers, and home-service businesses',
    pains:  [
      'Posting before/after job photos that look bad on Facebook and good on Instagram (or vice versa)',
      'Manually building before/after collages in Canva every week',
      'Watermarking job-site photos one by one before posting',
    ],
    outcome: 'Take two phone photos, get a complete proof-content pack — collage included — in 30 seconds.',
  },
  salons: {
    who:    'salons, med-spas, estheticians, and beauty professionals',
    pains:  [
      'Cropping treatment-result photos differently for Instagram, Facebook, Google Business, and the website',
      'Watermarking client results so other accounts cannot steal them',
      'Adding compliance disclaimers to before/after posts',
    ],
    outcome: 'Treatment photos to Instagram, Story, Google Business, watermarked, and disclaimer-overlay versions — in one click.',
  },
};

export function generateStaticParams() {
  return FOR_PAGES.map(p => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = FOR_PAGES.find(p => p.slug === slug);
  if (!page) return { title: 'Not found · Con-vrt' };
  const verticalLabel =
    page.vertical === 'realtors'    ? 'Realtors' :
    page.vertical === 'contractors' ? 'Contractors' :
                                       'Salons & Med-spas';
  return {
    title:       `Image Automation for ${verticalLabel} in ${page.city}, ${page.state} · Con-vrt`,
    description: `Resize, crop, and watermark ${verticalLabel.toLowerCase()} photos for every platform automatically. Free 20 credits/month — built for businesses in ${page.city}, ${page.state}.`,
    alternates:  { canonical: `/for/${page.slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = FOR_PAGES.find(p => p.slug === slug);
  if (!page) notFound();

  const copy = VERTICAL_COPY[page.vertical];
  const verticalLabel =
    page.vertical === 'realtors'    ? 'Realtors' :
    page.vertical === 'contractors' ? 'Contractors' :
                                       'Salons & Med-spas';

  return (
    <main className="mx-auto max-w-4xl px-5 py-16 md:px-8 md:py-24">
      <p className="eyebrow">For {copy.who.split(' and ')[0]}</p>
      <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] md:text-5xl">
        Image automation for {verticalLabel} in {page.city}, {page.state}
      </h1>
      <p className="mt-5 text-lg leading-7 text-muted">
        Con-vrt is built for {copy.who}. Upload one photo and get every platform-ready version — Instagram, Facebook, Google Business, MLS / website, watermarked, and more — in a single ZIP.
        Used by businesses across {page.state}.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/signup" className="btn">Try free in {page.city}</Link>
        <Link href={page.packHref} className="btn-secondary">See the {page.packName} →</Link>
      </div>

      <section className="mt-14 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="text-2xl font-black tracking-[-0.04em]">If this sounds familiar…</h2>
          <ul className="mt-4 space-y-3 text-sm leading-7 text-muted">
            {copy.pains.map(p => (
              <li key={p} className="flex gap-2"><span className="text-paper">·</span> {p}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-2xl font-black tracking-[-0.04em]">…here is what changes</h2>
          <p className="mt-4 text-sm leading-7 text-muted">{copy.outcome}</p>
          <Link href={page.packHref} className="mt-5 inline-flex border border-paper/35 px-4 py-2 text-xs font-bold uppercase tracking-widest hover:bg-paper hover:text-ink transition-colors">
            {page.packIcon} {page.packName}
          </Link>
        </div>
      </section>

      <section className="mt-16 border-t border-line pt-10">
        <h2 className="text-2xl font-black tracking-[-0.04em]">Why local businesses in {page.city} use Con-vrt</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          <li className="border border-line p-4">
            <p className="text-3xl font-black">7</p>
            <p className="mt-1 text-xs uppercase tracking-widest text-muted">platform sizes per upload</p>
          </li>
          <li className="border border-line p-4">
            <p className="text-3xl font-black">20</p>
            <p className="mt-1 text-xs uppercase tracking-widest text-muted">free credits each month</p>
          </li>
          <li className="border border-line p-4">
            <p className="text-3xl font-black">$0</p>
            <p className="mt-1 text-xs uppercase tracking-widest text-muted">to start — no credit card</p>
          </li>
        </ul>
      </section>

      <section className="mt-14 border border-paper/20 bg-paper/5 p-6 text-center">
        <h2 className="text-2xl font-black tracking-[-0.04em]">Start with 20 free image credits</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          That is enough to fully process about 3 listings, 20 job-site photos, or a week of social content for a small {verticalLabel.toLowerCase().replace(/s$/, '')}.
        </p>
        <Link href="/signup" className="btn mt-5 inline-flex">Sign up free →</Link>
      </section>
    </main>
  );
}
