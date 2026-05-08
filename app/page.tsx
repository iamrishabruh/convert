import Link from 'next/link';
import { PresetCard } from '@/components/PresetCard';

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="max-w-3xl">
          <div className="badge mb-5">Business image workflow automation</div>
          <h1 className="text-5xl font-black tracking-tight md:text-7xl">Upload once. Get every business image pack you need.</h1>
          <p className="mt-6 text-xl leading-8 text-slate-300">
            Convert turns raw photos into platform-ready ZIP folders for real estate listings, contractor proof posts, beauty content, websites, social media, Google Business, email, and client sharing.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn">Try Convert free</Link>
            <Link href="/pricing" className="btn-secondary">See pricing</Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-6 pb-24">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">Start with three money presets</h2>
            <p className="mt-2 text-slate-400">The MVP is focused on real workflows, not generic JPG-to-PNG conversion.</p>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          <PresetCard title="Real Estate Listing Pack" href="/presets/real-estate" description="Listing, website, social, email, Google Business, and watermarked versions from one upload." outputs={['Listing', 'WebP', 'Instagram', 'Google', 'Email']} />
          <PresetCard title="Before/After Proof Pack" href="/presets/contractors" description="Branded before/after content for contractors, cleaners, landscapers, remodelers, and local services." outputs={['Before/After', 'Facebook', 'Instagram', 'Website', 'Watermark']} />
          <PresetCard title="Beauty Content Pack" href="/presets/beauty" description="Polished beauty, salon, and med-spa image packs with disclaimer and watermark options." outputs={['Before/After', 'Story', 'Feed', 'Gallery', 'Disclaimer']} />
        </div>
      </section>
      <section className="border-y border-line bg-panel/40 py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 md:grid-cols-3">
          {[
            ['1', 'Choose a preset', 'Pick a workflow built around your business output needs.'],
            ['2', 'Upload photos', 'Add raw iPhone, JPG, PNG, or WebP images and apply brand settings.'],
            ['3', 'Download ZIP', 'Get organized folders with every platform-ready version.']
          ].map(([n,t,d]) => <div className="card" key={n}><div className="badge mb-4">Step {n}</div><h3 className="text-xl font-bold">{t}</h3><p className="mt-2 text-slate-300">{d}</p></div>)}
        </div>
      </section>
    </main>
  );
}
