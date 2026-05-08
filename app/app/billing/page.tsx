import { Suspense } from 'react';
import { BillingClient } from '@/components/BillingClient';

export default function BillingPage() {
  return (
    <main className="page-shell">
      <Suspense fallback={<p className="text-muted">Loading billing…</p>}>
        <BillingClient />
      </Suspense>
    </main>
  );
}
