import { PricingCards } from '@/components/PricingCards';

export default function PricingPage() {
  return (
    <main className="page-shell">
      <div className="mx-auto max-w-3xl text-center">
        <div className="badge mx-auto mb-4 w-fit">Simple usage-based plans</div>
        <h1 className="text-5xl font-black tracking-[-0.07em] md:text-6xl">Pricing</h1>
        <p className="mt-4 text-muted">One uploaded source image equals one credit. If Convert generates seven output files from one upload, you are still charged one image credit.</p>
      </div>
      <div className="mt-12"><PricingCards /></div>
    </main>
  );
}
