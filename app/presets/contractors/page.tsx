import Link from 'next/link';

const OUTPUTS = [
  { folder: '01-google-business-posts', size: '720 × 720',         format: 'JPEG',                    use: 'Google Business photo posts' },
  { folder: '02-facebook-posts',        size: '1200 × 630',        format: 'JPEG',                    use: 'Facebook page posts' },
  { folder: '03-instagram-feed',        size: '1080 × 1080',       format: 'JPEG',                    use: 'Instagram feed' },
  { folder: '04-instagram-story',       size: '1080 × 1920',       format: 'JPEG',                    use: 'Instagram / Facebook story' },
  { folder: '05-website-gallery',       size: 'up to 1400 × 1000', format: 'WebP',                    use: 'Website gallery, fast loading' },
  { folder: '06-watermarked',           size: 'up to 1400 × 1000', format: 'JPEG + watermark',        use: 'Estimate / proposal copies' },
  { folder: '00-before-after-collages', size: '1080 × 1080',       format: 'JPEG (requires 2 images)', use: 'Side-by-side before/after' },
  { folder: 'originals',               size: 'unchanged',          format: 'original',                use: 'Archive / reference copies' },
];

export default function ContractorsPage() {
  return (
    <main className="page-shell max-w-5xl">
      <div className="badge mb-5">Preset workflow</div>
      <h1 className="text-5xl font-black tracking-[-0.07em] md:text-6xl">
        Before/After Proof Pack
      </h1>
      <p className="mt-6 max-w-3xl text-xl leading-8 text-muted">
        Built for contractors, cleaners, landscapers, and remodelers. Upload job-site photos and get branded before/after content for every platform, plus a side-by-side collage when you upload a pair.
      </p>

      <div className="mt-10 grid gap-px border border-line">
        <div className="grid grid-cols-[2fr_1fr_1fr_2fr] gap-4 bg-panel/60 px-4 py-2 text-xs font-bold uppercase tracking-widest text-muted">
          <span>Output folder</span>
          <span>Dimensions</span>
          <span>Format</span>
          <span>Best for</span>
        </div>
        {OUTPUTS.map(o => (
          <div key={o.folder} className="grid grid-cols-[2fr_1fr_1fr_2fr] gap-4 border-t border-line bg-panel/20 px-4 py-3 text-sm hover:bg-panel/40 transition-colors">
            <span className="font-mono text-muted">{o.folder}/</span>
            <span className="text-paper">{o.size}</span>
            <span className="text-muted">{o.format}</span>
            <span className="text-muted">{o.use}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-3">
        <div className="border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          📐 Best results: source images at least 1080 px wide.
        </div>
        <div className="border border-line bg-panel/20 px-4 py-3 text-sm text-muted">
          💡 Upload 2 images (before first, then after) to automatically generate the side-by-side collage.
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          ['6', 'output files per photo'],
          ['+1', 'collage when 2 images uploaded'],
          ['1 credit', 'for the After image (Before is free)'],
        ].map(([n, l]) => (
          <div key={l} className="border border-line p-5 text-center">
            <p className="text-2xl font-black">{n}</p>
            <p className="mt-1 text-xs text-muted uppercase tracking-widest">{l}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link className="btn" href="/signup">Try this preset free →</Link>
        <Link className="btn-secondary" href="/app/upload">Go to upload →</Link>
      </div>
    </main>
  );
}
