import { ActiveJobBanner } from '@/components/ActiveJobBanner';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ActiveJobBanner />
      {children}
    </>
  );
}
