import Link from 'next/link';

const OUTPUTS = [
  { folder: '01-listing-ready-jpg',  size: 'up to 2048 × 1536', format: 'JPEG',             use: 'MLS / listing platforms' },
  { folder: '02-website-webp',        size: 'up to 1600 × 1200', format: 'WebP',             use: 'Website galleries, fast loading' },
  { folder: '03-instagram-square',    size: '1080 × 1080',       format: 'JPEG',             use: 'Instagram feed' },
  { folder: '04-instagram-story',     size: '1080 × 1920',       format: 'JPEG',             use: 'Instagram / Facebook story' },
  { folder: '05-google-business',     size: '720 × 720',         format: 'JPEG',             use: 'Google Business profile photos' },
  { folder: '06-email-compressed',    size: 'up to 1200 × 900',  format: 'JPEG',             use: 'Email newsletters, size-safe' },
  { folder: '07-watermarked',         size: 'up to 1600 × 1200', format: 'JPEG + watermark', use: 'Client-facing proofing copies' },
  { folder: 'originals',              size: 'unchanged',         format: 'original',         use: 'Archive / reference copies' },
];

export default function RealEstatePage() {
  return (
    <main className="page-shell max-w-5xl">
      <div className="badge mb-5">Preset workflow</div>
      <h1 className="text-5xl font-black tracking-[-0.07em] md:text-6xl">
        Real Estate Listing Pack
      </h1>
      <p className="mt-6 max-w-3xl text-xl leading-8 text-muted">
        Upload property photos once. Get 7 platform-ready versions per photo — listing, website, social media, Google Business, email, and watermarked copies — organized into labeled ZIP folders.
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

      <div className="mt-8 border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
        📐 Best results: source images at least 2048 px wide, landscape (4:3) orientation.
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          ['7', 'output files per photo'],
          ['1', 'ZIP per job, organized folders'],
          ['1 credit', 'per source image uploaded'],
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
