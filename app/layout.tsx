import './globals.css';
import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { RefTracker } from '@/components/RefTracker';

const SITE_URL  = process.env.NEXT_PUBLIC_SITE_URL || 'https://con-vrt.com';
const SITE_NAME = 'Con-vrt';
const TITLE       = 'Con-vrt — Business Image Packs';
const DESCRIPTION = 'Upload once. Generate platform-ready image packs for real estate, contractors, beauty businesses, and more.';

export const metadata: Metadata = {
  // metadataBase resolves all relative URLs (icons, OG images) against our real
  // domain — without this, social platforms see e.g. "/opengraph-image" and 404.
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  icons: {
    icon: '/convert-logo.png',
  },

  // Open Graph — controls how the site looks when shared on Facebook,
  // LinkedIn, Slack, iMessage, Discord, etc. The image itself is generated
  // dynamically by app/opengraph-image.tsx.
  openGraph: {
    type:        'website',
    siteName:    SITE_NAME,
    title:       TITLE,
    description: DESCRIPTION,
    url:         SITE_URL,
    locale:      'en_US',
    // No `images` here — Next.js auto-attaches app/opengraph-image.tsx.
  },

  // Twitter card — slightly different spec, same image.
  twitter: {
    card:        'summary_large_image',
    title:       TITLE,
    description: DESCRIPTION,
    site:        '@convrt',  // change if/when you make a Twitter account
  },

  // Tells search engines they're allowed to crawl + index.
  // robots.txt blocks /app/* + /api/* — this is the global default.
  robots: {
    index:  true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <RefTracker />
        <Navbar />
        {children}
        <Footer />
      </body>
    </html>
  );
}
