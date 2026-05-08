import { PLANS } from '@/lib/plans';
import CheckoutButton from './CheckoutButton';

export default function PricingPage() {
  return (
    <main className="container section">
      <div className="kicker">Pricing</div>
      <h1>Pay by source images, not output files.</h1>
      <p>One uploaded image counts as one credit, even if Convert creates seven output versions.</p>
      <div className="grid" style={{ marginTop: 28 }}>
        {Object.entries(PLANS).map(([key, plan]) => (
          <div className="card" key={key}>
            <h3>{plan.name}</h3>
            <h2>{plan.price}</h2>
            <p>{plan.limit.toLocaleString()} images/month</p>
            <ul>{plan.features.map(f => <li key={f}>{f}</li>)}</ul>
            {key === 'free' ? <a className="btn full secondary" href="/app/upload">Start free</a> : <CheckoutButton plan={key} />}
          </div>
        ))}
      </div>
    </main>
  );
}
