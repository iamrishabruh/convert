import Link from 'next/link';

export function PresetCard({ title, href, description, outputs }: { title: string; href: string; description: string; outputs: string[] }) {
  return (
    <div className="card flex min-h-full flex-col">
      <div className="mb-4 badge">Preset</div>
      <h3 className="text-2xl font-black tracking-[-0.05em]">{title}</h3>
      <p className="mt-3 text-muted">{description}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {outputs.map((o) => <span key={o} className="badge">{o}</span>)}
      </div>
      <Link href={href} className="btn-secondary mt-8 w-full">View preset</Link>
    </div>
  );
}
