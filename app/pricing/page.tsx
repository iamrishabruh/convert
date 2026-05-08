import { PricingCards } from '@/components/PricingCards';

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-20">
      <div className="mx-auto max-w-3xl text-center">
        <div className="badge mx-auto mb-4 w-fit">Simple usage-based plans</div>
        <h1 className="text-5xl font-black">Pricing</h1>
        <p className="mt-4 text-slate-300">One uploaded source image equals one credit. If Convert generates seven output files from one upload, you are still charged one image credit.</p>
      </div>
      <div className="mt-12"><PricingCards /></div>
    </main>
  );
}
