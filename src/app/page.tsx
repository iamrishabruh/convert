import Link from 'next/link';
import { PresetCards } from '@/components/PresetCards';

export default function Home() {
  return (
    <main>
      <section className="hero container">
        <div className="kicker">Business image workflow automation</div>
        <h1>Upload once. Get every image version your business needs.</h1>
        <p style={{ maxWidth: 720 }}>Convert turns raw business photos into organized image packs for listings, websites, social media, Google Business, email, and branded sharing.</p>
        <div className="row" style={{ marginTop: 28 }}>
          <Link className="btn" href="/app/upload">Start converting</Link>
          <Link className="btn secondary" href="/pricing">See pricing</Link>
        </div>
      </section>
      <section className="section container">
        <h2>Start with three business presets.</h2>
        <PresetCards />
      </section>
      <section className="section container">
        <div className="card">
          <h2>How it works</h2>
          <div className="grid">
            <div><h3>1. Upload</h3><p>Drop in JPG, PNG, WebP, or HEIC files.</p></div>
            <div><h3>2. Choose preset</h3><p>Real estate, contractors, or beauty workflows.</p></div>
            <div><h3>3. Download ZIP</h3><p>Get organized folders with platform-ready outputs.</p></div>
          </div>
        </div>
      </section>
    </main>
  );
}
