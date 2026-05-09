import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { COMPARE_PAGES } from '@/lib/seo-data';

export function generateStaticParams() {
  return COMPARE_PAGES.map(p => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = COMPARE_PAGES.find(p => p.slug === slug);
  if (!page) return { title: 'Not found · Con-vrt' };
  return {
    title:       `Con-vrt vs ${page.them} — Which is better for bulk image work? · Con-vrt`,
    description: `An honest comparison of Con-vrt vs ${page.them} for businesses that publish photos to multiple platforms. Pricing, features, ideal use cases.`,
    alternates:  { canonical: `/compare/${page.slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = COMPARE_PAGES.find(p => p.slug === slug);
  if (!page) notFound();

  return (
    <main className="mx-auto max-w-4xl px-5 py-16 md:px-8 md:py-24">
      <p className="eyebrow">Comparison</p>
      <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] md:text-5xl">
        Con-vrt vs {page.them}
      </h1>
      <p className="mt-5 text-lg leading-7 text-muted">{page.intro}</p>

      <section className="mt-10 overflow-x-auto border border-line">
        <table className="w-full text-sm">
          <thead className="bg-paper/5 text-left">
            <tr>
              <th className="p-3 font-bold">Feature</th>
              <th className="p-3 font-bold">Con-vrt</th>
              <th className="p-3 font-bold text-muted">{page.them}</th>
            </tr>
          </thead>
          <tbody>
            {page.rows.map((row, i) => (
              <tr key={row.feature} className={i > 0 ? 'border-t border-line' : ''}>
                <td className="p-3 font-bold">{row.feature}</td>
                <td className="p-3">{row.us}</td>
                <td className="p-3 text-muted">{row.them}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-black tracking-[-0.04em]">Where Con-vrt is the better fit</h2>
        <ul className="mt-4 space-y-3 text-sm leading-7 text-muted">
          {page.whyUs.map(r => (
            <li key={r} className="flex gap-2"><span className="text-paper">✓</span> {r}</li>
          ))}
        </ul>
      </section>

      <section className="mt-14 border border-paper/20 bg-paper/5 p-6 text-center">
        <h2 className="text-2xl font-black tracking-[-0.04em]">Try Con-vrt free</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          20 image credits per month, no card required. See if it fits your workflow before paying anything.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn">Sign up free</Link>
          <Link href="/pricing" className="btn-secondary">See pricing</Link>
        </div>
      </section>
    </main>
  );
}
