import Link from 'next/link';
import { PRESETS } from '@/lib/presets';
export default function Page(){ const p=PRESETS['real-estate']; return <main className="container section"><span className="badge">{p.niche}</span><h1>{p.name}</h1><p>{p.description}</p><div className="card"><h3>Generated folders</h3><ul>{p.outputs.map(o=><li key={o.folder}>{o.folder} — {o.width}×{o.height} {o.format}</li>)}</ul></div><Link className="btn" href="/app/upload">Try this preset</Link></main>}
