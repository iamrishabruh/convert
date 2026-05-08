import Link from 'next/link';

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-glow">Admin</p>
      <h1 className="mt-2 text-4xl font-black">Convert operations</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Link href="/admin/jobs" className="card">
          <h2 className="text-xl font-bold">Recent jobs</h2>
          <p className="mt-2 text-sm text-slate-300">Review queued, processing, completed, and failed conversion jobs.</p>
        </Link>
        <Link href="/admin/preset-requests" className="card">
          <h2 className="text-xl font-bold">Preset requests</h2>
          <p className="mt-2 text-sm text-slate-300">Manage the custom preset sales funnel and request status.</p>
        </Link>
      </div>
    </main>
  );
}
