import Link from 'next/link';

const data = {
  'real-estate': ['Real Estate Listing Pack', 'Upload property photos once and generate listing, website, social, Google Business, email, and watermarked versions.'],
  contractors: ['Before/After Proof Pack', 'Turn job-site photos into branded before/after proof assets for Google, Facebook, Instagram, websites, and estimates.'],
  beauty: ['Beauty Content Pack', 'Create polished before/after, social, website, Google Business, watermark, and disclaimer versions for beauty businesses.']
} as const;

export default function PresetPage() {
  const [title, desc] = data['contractors'];
  return (
    <main className="page-shell max-w-5xl">
      <div className="badge mb-5">Preset workflow</div>
      <h1 className="text-5xl font-black tracking-[-0.07em] md:text-6xl">{title}</h1>
      <p className="mt-6 max-w-3xl text-xl leading-8 text-muted">{desc}</p>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {['Resize and crop', 'Compress outputs', 'Organized ZIP folders', 'Watermark and filename rules', 'Monthly usage limits', 'Custom preset request'].map((x) => <div key={x} className="card">✓ {x}</div>)}
      </div>
      <Link className="btn mt-10" href="/signup">Try this preset</Link>
    </main>
  );
}
