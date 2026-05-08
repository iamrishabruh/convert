import './globals.css';
import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { ActiveJobBanner } from '@/components/ActiveJobBanner';

export const metadata: Metadata = {
  title: 'Convert — Business Image Packs',
  description: 'Upload once. Generate platform-ready image packs for real estate, contractors, beauty businesses, and more.',
  icons: {
    icon: '/convert-logo.svg'
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Navbar />
        <ActiveJobBanner />
        {children}
      </body>
    </html>
  );
}
