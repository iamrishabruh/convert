import './globals.css';
import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { ActiveJobBanner } from '@/components/ActiveJobBanner';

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
        <Navbar />
        <ActiveJobBanner />
        {children}
      </body>
    </html>
  );
}
