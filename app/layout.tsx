import './globals.css';
import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { RefTracker } from '@/components/RefTracker';

export const metadata: Metadata = {
  title: 'Con-vrt — Business Image Packs',
  description: 'Upload once. Generate platform-ready image packs for real estate, contractors, beauty businesses, and more.',
  icons: {
    icon: '/convert-logo.png'
  }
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
