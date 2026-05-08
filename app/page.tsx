import Link from 'next/link';
import { PresetCard } from '@/components/PresetCard';
import { Logo } from '@/components/Logo';

export default function HomePage() {
  return (
    <main>
      <section className="page-shell text-center">
        <div className="mx-auto flex max-w-4xl flex-col items-center">
          <Logo size="hero" />
          <div className="badge mt-10">Business image workflow automation</div>
          <h1 className="mt-6 text-5xl font-black tracking-[-0.08em] md:text-7xl">Upload once. Get every business image pack you need.</h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-muted md:text-xl">
            Convert turns raw photos into platform-ready ZIP folders for real estate listings, contractor proof posts, beauty content, websites, social media, Google Business, email, and client sharing.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn">Try Convert free</Link>
            <Link href="/pricing" className="btn-secondary">See pricing</Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pb-24 md:px-8">
        <div className="mb-10 flex items-end justify-between gap-4">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Preset workflows</p>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.05em] md:text-4xl">Start with three revenue-ready packs</h2>
            <p className="mt-3 text-muted">Focused workflows for business outputs, not generic JPG-to-PNG conversion.</p>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          <PresetCard title="Real Estate Listing Pack" href="/presets/real-estate" description="Listing, website, social, email, Google Business, and watermarked versions from one upload." outputs={['Listing', 'WebP', 'Instagram', 'Google', 'Email']} />
          <PresetCard title="Before/After Proof Pack" href="/presets/contractors" description="Branded before/after content for contractors, cleaners, landscapers, remodelers, and local services." outputs={['Before/After', 'Facebook', 'Instagram', 'Website', 'Watermark']} />
          <PresetCard title="Beauty Content Pack" href="/presets/beauty" description="Polished beauty, salon, and med-spa image packs with disclaimer and watermark options." outputs={['Before/After', 'Story', 'Feed', 'Gallery', 'Disclaimer']} />
        </div>
      </section>
      <section className="border-y border-line bg-black/10 py-20">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 md:grid-cols-3 md:px-8">
          {[
            ['1', 'Choose a preset', 'Pick a workflow built around your business output needs.'],
            ['2', 'Upload photos', 'Add raw iPhone, JPG, PNG, or WebP images and apply brand settings.'],
            ['3', 'Download ZIP', 'Get organized folders with every platform-ready version.']
          ].map(([n,t,d]) => <div className="card" key={n}><div className="badge mb-4">Step {n}</div><h3 className="text-xl font-bold tracking-[-0.03em]">{t}</h3><p className="mt-2 text-muted">{d}</p></div>)}
        </div>
      </section>
    </main>
  );
}
