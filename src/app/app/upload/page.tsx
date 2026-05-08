'use client';
import { useState } from 'react';
import { PRESETS, PresetKey } from '@/lib/presets';

export default function UploadPage() {
  const [preset, setPreset] = useState<PresetKey>('real-estate');
  const [files, setFiles] = useState<FileList | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [watermarkText, setWatermarkText] = useState('');
  const [filenamePrefix, setFilenamePrefix] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!files || files.length === 0) { setMessage('Add at least one image.'); return; }
    setLoading(true); setMessage('Uploading and queuing job...');
    const fd = new FormData();
    fd.append('preset', preset);
    fd.append('businessName', businessName);
    fd.append('watermarkText', watermarkText || businessName);
    fd.append('filenamePrefix', filenamePrefix || businessName || 'convert');
    Array.from(files).forEach(file => fd.append('images', file));
    const res = await fetch('/api/jobs/create', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) { setMessage(data.error || 'Job creation failed.'); setLoading(false); return; }
    window.location.href = `/app/jobs/${data.jobId}`;
  }

  const selected = PRESETS[preset];
  return <main className="container section"><h1>Create image pack</h1><p>Upload source images. One source image counts as one monthly credit.</p><form className="card" onSubmit={submit}><div className="field"><label>Preset</label><select value={preset} onChange={e=>setPreset(e.target.value as PresetKey)}>{Object.values(PRESETS).map(p=><option key={p.key} value={p.key}>{p.name}</option>)}</select><p className="muted">Creates {selected.outputs.length} outputs per source image.</p></div><div className="field"><label>Images</label><div className="drop"><input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={e=>setFiles(e.target.files)} /><p>{files?.length || 0} selected</p></div></div><div className="grid"><div className="field"><label>Business name</label><input value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Apex Realty" /></div><div className="field"><label>Filename prefix</label><input value={filenamePrefix} onChange={e=>setFilenamePrefix(e.target.value)} placeholder="apex-main-st" /></div><div className="field"><label>Watermark text</label><input value={watermarkText} onChange={e=>setWatermarkText(e.target.value)} placeholder="Apex Realty" /></div></div><button className="btn" disabled={loading}>{loading ? 'Queuing…' : 'Create queued job'}</button>{message && <p className="alert">{message}</p>}</form></main>
}
