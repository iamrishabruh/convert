import Link from 'next/link';

export default function AdminPage() {
  return (
    <main className="page-shell max-w-5xl">
      <p className="eyebrow">Admin</p>
      <h1 className="mt-3 text-4xl font-black tracking-[-0.06em]">Con-vrt operations</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Link href="/admin/jobs" className="card">
          <h2 className="text-xl font-bold">Recent jobs</h2>
          <p className="mt-2 text-sm text-muted">Review queued, processing, completed, and failed conversion jobs.</p>
        </Link>
        <Link href="/admin/preset-requests" className="card">
          <h2 className="text-xl font-bold">Preset requests</h2>
          <p className="mt-2 text-sm text-muted">Manage the custom preset sales funnel and request status.</p>
        </Link>
      </div>
    </main>
  );
}
