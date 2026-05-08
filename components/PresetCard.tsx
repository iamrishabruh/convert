import Link from 'next/link';

export function PresetCard({ title, href, description, outputs }: { title: string; href: string; description: string; outputs: string[] }) {
  return (
    <div className="card">
      <div className="mb-4 badge">Preset</div>
      <h3 className="text-2xl font-bold">{title}</h3>
      <p className="mt-3 text-slate-300">{description}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {outputs.map((o) => <span key={o} className="badge">{o}</span>)}
      </div>
      <Link href={href} className="btn-secondary mt-6 w-full">View preset</Link>
    </div>
  );
}
