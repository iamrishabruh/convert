'use client';
import { createBrowserSupabase } from '@/lib/supabase-browser';

const plans = [
  { key: 'starter', name: 'Starter', price: '$9/mo', images: '250 images/month · 50 images/job', features: ['All core presets', 'ZIP download', 'Custom watermarking', 'Convert watermark removed'] },
  { key: 'business', name: 'Business', price: '$29/mo', images: '1,500 images/month · 100 images/job', features: ['Saved brand kit', 'Custom filename prefix', 'Watermarking', '250 stored jobs'] },
  { key: 'pro', name: 'Pro', price: '$79/mo', images: '7,500 images/month · 250 images/job', features: ['Priority queue processing', 'Saved brand kit', 'Custom filename prefix', '1,000 stored jobs'] }
];

export function PricingCards() {
  async function checkout(plan: string) {
    const supabase = createBrowserSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      window.location.href = `/signup?plan=${plan}`;
      return;
    }
    const res = await fetch('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}` },
      body: JSON.stringify({ plan })
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Checkout failed');
    window.location.href = json.url;
  }
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {plans.map((p) => (
        <div className="card" key={p.key}>
          <h3 className="text-2xl font-black tracking-[-0.05em]">{p.name}</h3>
          <p className="mt-3 text-4xl font-black tracking-[-0.06em]">{p.price}</p>
          <p className="mt-2 text-muted">{p.images}</p>
          <ul className="mt-6 space-y-2 text-sm text-muted">
            {p.features.map((f) => <li key={f}>✓ {f}</li>)}
          </ul>
          <button className="btn mt-6 w-full" onClick={() => checkout(p.key)}>Start {p.name}</button>
        </div>
      ))}
    </div>
  );
}
