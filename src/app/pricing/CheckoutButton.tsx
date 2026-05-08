'use client';
import { useState } from 'react';

export default function CheckoutButton({ plan }: { plan: string }) {
  const [loading, setLoading] = useState(false);
  async function checkout() {
    setLoading(true);
    const res = await fetch('/api/stripe/create-checkout-session', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan })
    });
    const data = await res.json();
    if (!res.ok) { alert(data.error || 'Checkout failed'); setLoading(false); return; }
    window.location.href = data.url;
  }
  return <button className="btn full" onClick={checkout} disabled={loading}>{loading ? 'Opening…' : 'Upgrade'}</button>;
}
