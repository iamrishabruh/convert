import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { TEMPLATE_PAGES } from '@/lib/seo-data';

export function generateStaticParams() {
  return TEMPLATE_PAGES.map(p => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = TEMPLATE_PAGES.find(p => p.slug === slug);
  if (!page) return { title: 'Not found · Con-vrt' };
  return {
    title:       `${page.title} — Step-by-step template · Con-vrt`,
    description: page.intro,
    alternates:  { canonical: `/templates/${page.slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = TEMPLATE_PAGES.find(p => p.slug === slug);
  if (!page) notFound();

  // HowTo JSON-LD for rich-result eligibility
  const howToJsonLd = {
    '@context': 'https://schema.org',
    '@type':    'HowTo',
    name:        page.title,
    description: page.intro,
    step:        page.workflow.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s }))
  };

  return (
    <main className="mx-auto max-w-3xl px-5 py-16 md:px-8 md:py-24">
      <p className="eyebrow">Template</p>
      <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] md:text-5xl">{page.title}</h1>
      <p className="mt-5 text-lg leading-7 text-muted">{page.intro}</p>

      <section className="mt-10">
        <h2 className="text-xl font-black tracking-[-0.03em]">The workflow</h2>
        <ol className="mt-4 space-y-3">
          {page.workflow.map((s, i) => (
            <li key={s} className="flex gap-4 border border-line p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-paper text-sm font-black">{i + 1}</span>
              <span className="text-sm leading-7">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        <Link href={page.toolHref} className="card group block transition-transform hover:-translate-y-0.5">
          <p className="eyebrow">Free tool</p>
          <p className="mt-2 text-base font-bold">Open the related free tool</p>
          <p className="mt-2 text-sm text-muted">No signup. Use it for one-off conversions.</p>
        </Link>
        <Link href={page.packHref} className="card group block transition-transform hover:-translate-y-0.5 border border-paper/30 bg-paper/5">
          <p className="eyebrow">Or use the full pack</p>
          <p className="mt-2 text-base font-bold">Get every output in one ZIP</p>
          <p className="mt-2 text-sm text-muted">Sign up free — 20 credits/month, no card required.</p>
        </Link>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToJsonLd) }} />
    </main>
  );
}
