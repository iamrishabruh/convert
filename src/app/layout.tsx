import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Convert — Business Image Packs',
  description: 'Upload once. Get every platform-ready image pack your business needs.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="container">
          <nav className="nav">
            <Link href="/" className="logo">Convert</Link>
            <div className="links">
              <Link href="/presets/real-estate">Real estate</Link>
              <Link href="/presets/contractors">Contractors</Link>
              <Link href="/presets/beauty">Beauty</Link>
              <Link href="/pricing">Pricing</Link>
              <Link className="btn secondary" href="/login">Log in</Link>
              <Link className="btn" href="/app/upload">Try free</Link>
            </div>
          </nav>
        </div>
        {children}
      </body>
    </html>
  );
}
