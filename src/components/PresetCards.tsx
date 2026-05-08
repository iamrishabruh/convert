import Link from 'next/link';
import { PRESETS } from '@/lib/presets';

export function PresetCards() {
  return (
    <div className="grid">
      {Object.values(PRESETS).map((preset) => (
        <div className="card" key={preset.key}>
          <span className="badge">{preset.niche}</span>
          <h3 style={{ marginTop: 14 }}>{preset.name}</h3>
          <p>{preset.description}</p>
          <p className="muted">Outputs: {preset.outputs.map(o => o.label).join(', ')}</p>
          <Link className="btn secondary" href={`/presets/${preset.key === 'contractor' ? 'contractors' : preset.key}`}>View preset</Link>
        </div>
      ))}
    </div>
  );
}
