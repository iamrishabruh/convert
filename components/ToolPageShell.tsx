import Link from 'next/link';
import { SimpleTool, SimpleToolConfig } from '@/components/SimpleTool';
import { ALL_FREE_TOOLS } from '@/lib/free-tools';

export type ToolPageShellProps = {
  /** URL slug of THIS tool — excluded from the related-tools sidebar */
  slug: string;
  h1:    string;
  intro: string;
  /** Bullet list of who this tool is good for (3–5 items) */
  bestFor: string[];
  /** "How to" steps (3–4 items, drives featured-snippet eligibility) */
  steps: string[];
  /** FAQs (drives long-tail SEO + adds JSON-LD FAQ schema) */
  faqs: { q: string; a: string }[];
  /** Bottom CTA — pack to upsell to */
  upsell: { href: string; title: string; body: string };
  cfg: SimpleToolConfig;
};

export function ToolPageShell(props: ToolPageShellProps) {
  const { slug, h1, intro, bestFor, steps, faqs, upsell, cfg } = props;

  const related = ALL_FREE_TOOLS.filter(t => t.slug !== slug).slice(0, 5);

  // FAQ JSON-LD for Google's rich-result eligibility
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type':    'FAQPage',
    mainEntity: faqs.map(f => ({
      '@type': 'Question',
      name:    f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  };
  const howToJsonLd = {
    '@context': 'https://schema.org',
    '@type':    'HowTo',
    name:       h1,
    step:       steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s }))
  };

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:px-8 md:py-16 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-12">

        {/* ── Hero ──────────────────────────────────────────────────── */}
        <header className="space-y-4">
          <p className="eyebrow">Free tool · no signup</p>
          <h1 className="text-4xl font-black tracking-[-0.05em] md:text-5xl">{h1}</h1>
          <p className="max-w-2xl text-lg leading-7 text-muted">{intro}</p>
        </header>

        {/* ── Tool ───────────────────────────────────────────────────── */}
        <section className="card">
          <SimpleTool cfg={cfg} />
        </section>

        {/* ── Best for + Steps (two columns) ────────────────────────── */}
        <section className="grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-xl font-black tracking-[-0.03em]">Who this is for</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {bestFor.map(b => (
                <li key={b} className="flex gap-2"><span className="text-paper">✓</span> {b}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-black tracking-[-0.03em]">How to use it</h2>
            <ol className="mt-3 space-y-2 text-sm text-muted">
              {steps.map((s, i) => (
                <li key={s} className="flex gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center border border-paper text-[10px] font-black">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── FAQ ────────────────────────────────────────────────────── */}
        <section>
          <h2 className="text-2xl font-black tracking-[-0.04em]">Frequently asked</h2>
          <div className="mt-5 divide-y divide-line border border-line">
            {faqs.map(f => (
              <details key={f.q} className="group p-5">
                <summary className="cursor-pointer list-none text-base font-bold transition-colors hover:text-paper">
                  <span className="mr-2 inline-block transition-transform group-open:rotate-90">▸</span>
                  {f.q}
                </summary>
                <p className="mt-3 pl-6 text-sm leading-7 text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ── Bottom upsell ─────────────────────────────────────────── */}
        <section className="border border-paper/20 bg-paper/5 p-6">
          <p className="eyebrow">From the same team</p>
          <h2 className="mt-2 text-2xl font-black tracking-[-0.04em]">{upsell.title}</h2>
          <p className="mt-2 text-sm text-muted">{upsell.body}</p>
          <Link href={upsell.href} className="btn mt-5 inline-flex">Try Con-vrt free →</Link>
        </section>

        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToJsonLd) }} />
      </div>

      {/* ── Sidebar: related tools ─────────────────────────────────── */}
      <aside className="space-y-3 self-start lg:sticky lg:top-24">
        <p className="eyebrow">More free tools</p>
        <div className="border border-line">
          {related.map(t => (
            <Link
              key={t.slug}
              href={`/tools/${t.slug}`}
              className="block border-b border-line/60 p-3 text-sm transition-colors last:border-0 hover:bg-paper/5"
            >
              <p className="font-bold text-paper">{t.name}</p>
              <p className="mt-0.5 text-xs text-muted">{t.short}</p>
            </Link>
          ))}
        </div>
        <Link href="/tools" className="block text-xs font-bold uppercase tracking-widest text-muted hover:text-paper">
          See all free tools →
        </Link>
      </aside>
    </main>
  );
}
