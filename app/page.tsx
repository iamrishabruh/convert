import Link from 'next/link';
import { PresetCard } from '@/components/PresetCard';

export default function HomePage() {
  return (
    <main>
      {/* Hero */}
      <section className="page-shell text-center">
        <div className="mx-auto flex max-w-4xl flex-col items-center">
          <div className="badge mb-5">Business image workflow automation</div>
          <h1 className="text-5xl font-black tracking-[-0.08em] md:text-7xl">
            Upload once.<br className="hidden md:block" /> Get every business<br className="hidden md:block" /> image pack you need.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-muted">
            Con-vrt turns raw photos into organized ZIP folders — platform-ready for real estate listings, contractor proof posts, beauty content, social media, and Google Business.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn">Try Con-vrt free</Link>
            <Link href="/pricing" className="btn-secondary">See pricing</Link>
          </div>

          {/* Proof bar */}
          <div className="mt-12 grid grid-cols-3 gap-px border border-line w-full max-w-lg">
            {[
              ['7', 'output files per upload'],
              ['3', 'preset workflows'],
              ['1', 'ZIP, ready to use'],
            ].map(([n, l]) => (
              <div key={l} className="bg-panel/40 px-4 py-4 text-center">
                <p className="text-2xl font-black tracking-tight">{n}</p>
                <p className="mt-0.5 text-xs text-muted uppercase tracking-widest">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Presets */}
      <section className="mx-auto max-w-7xl px-5 pb-24 md:px-8">
        <div className="mb-10 text-center">
          <p className="eyebrow">Preset workflows</p>
          <h2 className="mt-3 text-3xl font-black tracking-[-0.05em] md:text-4xl">
            Three revenue-ready packs
          </h2>
          <p className="mt-3 text-muted">
            Built for real business outputs — not generic JPG-to-PNG conversion.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          <PresetCard
            title="Real Estate Listing Pack"
            href="/presets/real-estate"
            description="Upload a property photo once and get all 7 platform-ready versions in one ZIP."
            outputs={['2048×1536 Listing', 'Website WebP', 'Instagram', 'Google Business', 'Email', 'Watermarked']}
            outputCount={7}
          />
          <PresetCard
            title="Before/After Proof Pack"
            href="/presets/contractors"
            description="Turn job-site photos into branded proof content for Google, Facebook, Instagram, and websites."
            outputs={['Google Business', 'Facebook', 'Instagram', 'Website', 'Before/After Collage']}
            outputCount={6}
          />
          <PresetCard
            title="Beauty Content Pack"
            href="/presets/beauty"
            description="Polished image packs for salons and med-spas — social, website, watermarked, and disclaimer versions."
            outputs={['Instagram Feed', 'Story', 'Website', 'Google', 'Watermarked', 'Disclaimer']}
            outputCount={6}
          />
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-black/10 py-20">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-10 text-center">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-3 text-2xl font-black tracking-[-0.05em]">Three steps. One ZIP.</h2>
          </div>
          <div className="grid gap-0 md:grid-cols-3">
            {([
              ['01', 'Choose a preset', 'Pick the workflow that matches your business — real estate, contracting, or beauty.'],
              ['02', 'Upload your photos', 'Drop in raw iPhone photos, JPGs, PNGs, or WebP files. Add your brand name and watermark.'],
              ['03', 'Download your ZIP', 'Get a ZIP organized into labeled folders — one for every platform you post to.'],
            ] as const).map(([n, t, d], i) => (
              <div key={n} className={`border border-line p-8 ${i > 0 ? 'border-l-0' : ''}`}>
                <p className="text-5xl font-black tracking-tighter text-muted/30">{n}</p>
                <h3 className="mt-4 text-xl font-black tracking-[-0.03em]">{t}</h3>
                <p className="mt-2 text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="page-shell text-center">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-3xl font-black tracking-[-0.06em] md:text-4xl">
            Stop exporting images manually.
          </h2>
          <p className="mt-4 text-muted">
            20 free image credits every month. No card required.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href="/signup" className="btn">Start for free</Link>
            <Link href="/tools/resize" className="btn-secondary">Try the free resizer</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
