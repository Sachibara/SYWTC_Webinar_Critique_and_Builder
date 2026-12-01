import { useCallback, useEffect, useState } from 'react';
import { Trash2, Upload, FileText } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { callFunction } from '@/lib/api';
import Spinner from '@/components/Spinner';
import Notice from '@/components/Notice';

const TYPES = [
  ['book', 'Book'], ['webinar_transcript', 'Webinar pitch transcript'], ['summit_transcript', 'Summit pitch transcript'],
  ['challenge_transcript', 'Challenge pitch transcript'], ['founder_voice', 'Founder voice reference (e.g. YouTube transcript)'], ['other', 'Other'],
];

/** Admin-only Knowledge Library: confidential sources that ground the coach (RAG). */
export default function Admin() {
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const [form, setForm] = useState({ title: '', source_type: 'webinar_transcript', text: '' });

  const load = useCallback(() => callFunction('knowledgeAdmin', { action: 'stats' }).then(setStats).catch((e) => setMsg({ kind: 'error', text: e.message })), []);
  useEffect(() => { load(); }, [load]);

  const uploadPack = async (file) => {
    if (!file) return;
    setBusy('Uploading and indexing pack…'); setMsg(null);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const r = await callFunction('knowledgeAdmin', { action: 'ingest_pack', file_uri });
      setMsg({ kind: 'info', text: `Indexed: ${r.sources.map((s) => `${s.title} (${s.count} chunks)`).join(', ')}` });
      load();
    } catch (e) { setMsg({ kind: 'error', text: e.message }); }
    finally { setBusy(null); }
  };

  const readTextFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    setForm((f) => ({ ...f, text, title: f.title || file.name.replace(/\.[^.]+$/, '') }));
  };

  const ingestText = async (e) => {
    e.preventDefault();
    setBusy('Indexing source…'); setMsg(null);
    try {
      const r = await callFunction('knowledgeAdmin', { action: 'ingest_text', ...form });
      setMsg({ kind: 'info', text: `Added "${form.title}" (${r.chunks} chunks).` });
      setForm({ title: '', source_type: form.source_type, text: '' });
      load();
    } catch (err) { setMsg({ kind: 'error', text: err.message }); }
    finally { setBusy(null); }
  };

  const remove = async (s) => {
    if (!confirm(`Remove "${s.title}" from the knowledge base?`)) return;
    setBusy('Removing…');
    try { await callFunction('knowledgeAdmin', { action: 'delete_source', source_id: s.source_id }); load(); }
    catch (e) { setMsg({ kind: 'error', text: e.message }); }
    finally { setBusy(null); }
  };

  return (
    <div className="py-8 space-y-8">
      <div>
        <p className="subhead text-gold-600">Admin</p>
        <h1 className="text-5xl">Knowledge library</h1>
        <p className="mt-2 text-sm text-ink-600 max-w-3xl">These confidential sources ground every coaching answer through retrieval (the coach looks up relevant passages and cites them). Only admins can see this page or the raw text; clients only see short citations. Changes take effect within about 10 minutes.</p>
      </div>
      {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
      {busy && <Spinner label={busy} />}

      <section className="card p-5">
        <h2 className="text-2xl">Sources</h2>
        {!stats ? <Spinner /> : (
          <>
            <p className="text-sm text-ink-500 mt-1">{stats.chunks} indexed passages</p>
            {stats.sources.length === 0 ? <p className="mt-3 text-sm">No sources yet — upload the book pack below to get started.</p> : (
              <ul className="mt-3 divide-y divide-ink-100">
                {stats.sources.map((s) => (
                  <li key={s.id} className="py-2.5 flex items-center gap-3 text-sm">
                    <FileText size={16} className="text-ink-400" aria-hidden="true" />
                    <div className="flex-1"><b>{s.title}</b><span className="text-ink-500"> · {s.source_type.replace('_', ' ')} · {s.chunk_count} passages</span></div>
                    <button onClick={() => remove(s)} className="btn-ghost px-2 py-1" aria-label={`Remove ${s.title}`}><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section className="card p-5">
        <h2 className="text-2xl">Upload a knowledge pack</h2>
        <p className="text-sm text-ink-600 mt-1">A <code>.json</code> pack built from the books (see the deployment guide). Uploading replaces any earlier version of the same source. Never commit packs to GitHub.</p>
        <label className="btn-gold mt-3 cursor-pointer"><Upload size={16} /> Choose pack file
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => uploadPack(e.target.files?.[0])} disabled={!!busy} />
        </label>
      </section>

      <section className="card p-5">
        <h2 className="text-2xl">Add a transcript or reference</h2>
        <form onSubmit={ingestText} className="mt-3 grid gap-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="grid gap-1"><span className="label">Title</span><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Corporate Selling Secrets webinar — March 2025" /></label>
            <label className="grid gap-1"><span className="label">Type</span>
              <select className="input" value={form.source_type} onChange={(e) => setForm({ ...form, source_type: e.target.value })}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
          </div>
          <label className="grid gap-1"><span className="label">Text (or load a .txt / .vtt / .srt file)</span>
            <textarea className="input min-h-[160px]" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Paste the transcript here…" required />
          </label>
          <div className="flex flex-wrap gap-2">
            <label className="btn-ghost cursor-pointer"><FileText size={16} /> Load file<input type="file" accept=".txt,.vtt,.srt,.md,text/plain" className="sr-only" onChange={(e) => readTextFile(e.target.files?.[0])} /></label>
            <button className="btn-black" disabled={!!busy}>Add to knowledge base</button>
          </div>
        </form>
      </section>
    </div>
  );
}
