import Link from 'next/link';

export function PresetCard({
  title,
  href,
  description,
  outputs,
  outputCount
}: {
  title: string;
  href: string;
  description: string;
  outputs: string[];
  outputCount?: number;
}) {
  return (
    <div className="card flex min-h-full flex-col">
      <div className="flex items-center justify-between">
        <div className="badge">Preset</div>
        {outputCount && (
          <span className="text-xs text-muted">{outputCount} files per upload</span>
        )}
      </div>
      <h3 className="mt-4 text-2xl font-black tracking-[-0.05em]">{title}</h3>
      <p className="mt-3 text-muted">{description}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {outputs.map((o) => <span key={o} className="badge">{o}</span>)}
      </div>
      <Link href={href} className="btn mt-8 w-full">
        See what you get →
      </Link>
    </div>
  );
}
