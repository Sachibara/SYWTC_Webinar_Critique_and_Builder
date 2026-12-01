import { useEffect, useState } from 'react';
import { Mic, MicOff, Sparkles } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { callFunction } from '@/lib/api';
import Spinner from '@/components/Spinner';
import Notice from '@/components/Notice';
import useSpeech from '@/hooks/useSpeech';

const empty = { profile_id: null, name: 'My voice', self_description: '', samples_text: '', urls: ['', '', ''] };

/** The client's own voice — used for every script the builder writes for them. */
export default function Voices({ user }) {
  const [profiles, setProfiles] = useState(null);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [sources, setSources] = useState([]);
  const speech = useSpeech({ onFinal: (t) => setForm((f) => ({ ...f, self_description: `${f.self_description} ${t}`.trim() })) });

  const load = () => base44.entities.ClientVoiceProfile.filter({ created_by_id: user.id }, '-updated_date', 20).then(setProfiles).catch(() => setProfiles([]));
  useEffect(() => { load(); }, [user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null); setSources([]);
    try {
      const r = await callFunction('voiceProfile', { ...form, urls: form.urls.filter(Boolean) });
      setSources(r.sources ?? []);
      setForm({ ...empty, profile_id: r.profile.id, name: r.profile.name, self_description: r.profile.self_description ?? '' });
      setMsg({ kind: 'info', text: `Saved “${r.profile.name}”. Pick it in the builder and every script will be written in this voice.` });
      load();
    } catch (err) { setMsg({ kind: 'error', text: err.message }); }
    finally { setBusy(false); }
  };

  return (
    <div className="py-8 grid lg:grid-cols-[1.1fr_1fr] gap-8">
      <section>
        <p className="subhead text-gold-600">Your voice, not ours</p>
        <h1 className="text-5xl">Teach me how you talk</h1>
        <p className="mt-2 text-sm text-ink-600">Your coach gives feedback in the Speak Your Way To Cash® coaching style — but every script it writes for you should sound like <b>you</b>. Describe your style, paste something you&apos;ve written or said, and/or add links to your own videos (public YouTube or Vimeo with captions).</p>
        <form onSubmit={submit} className="mt-5 grid gap-4">
          <label className="grid gap-1"><span className="label">Profile name</span><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <div className="grid gap-1">
            <label htmlFor="selfdesc" className="label">How would you describe your speaking style?</label>
            <div className="flex gap-2 items-start">
              <textarea id="selfdesc" className="input min-h-[90px]" value={form.self_description} onChange={(e) => setForm({ ...form, self_description: e.target.value })} placeholder="e.g. Warm and funny, faith-based, I say 'friend' a lot, short sentences, I tell stories about my kids…" />
              {speech.supported && <button type="button" className={`btn h-11 w-11 p-0 shrink-0 ${speech.listening ? 'bg-red-600 text-white' : 'btn-ghost'}`} onClick={speech.listening ? speech.stop : speech.start} aria-label={speech.listening ? 'Stop voice input' : 'Describe it out loud'}>{speech.listening ? <MicOff size={18} /> : <Mic size={18} />}</button>}
            </div>
          </div>
          <label className="grid gap-1"><span className="label">Paste a sample (transcript, email, post…)</span><textarea className="input min-h-[120px]" value={form.samples_text} onChange={(e) => setForm({ ...form, samples_text: e.target.value })} placeholder="The more you paste, the better I match you (600+ words is ideal)." /></label>
          <fieldset className="grid gap-2"><legend className="label mb-1">Links to your own videos (optional)</legend>
            {form.urls.map((u, i) => <input key={i} className="input" value={u} onChange={(e) => { const urls = [...form.urls]; urls[i] = e.target.value; setForm({ ...form, urls }); }} placeholder="https://www.youtube.com/watch?v=…" aria-label={`Video link ${i + 1}`} />)}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button className="btn-gold" disabled={busy}><Sparkles size={16} />{form.profile_id ? 'Refine this voice' : 'Learn my voice'}</button>
            {form.profile_id && <button type="button" className="btn-ghost" onClick={() => setForm(empty)}>New profile</button>}
          </div>
          {busy && <Spinner label="Listening to your samples…" />}
          {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
          {sources.length > 0 && <ul className="text-xs space-y-1">{sources.map((s) => <li key={s.url}>{s.ok ? '✓' : '✗'} {s.url} — {s.ok ? `${s.words} words from ${s.source}` : s.error}</li>)}</ul>}
        </form>
      </section>
      <section>
        <h2 className="text-3xl">Saved voices</h2>
        {!profiles ? <Spinner /> : profiles.length === 0 ? <p className="text-sm text-ink-500 mt-2">None yet.</p> : (
          <ul className="mt-3 space-y-3">
            {profiles.map((p) => (
              <li key={p.id} className="card p-4">
                <div className="flex items-center gap-2"><h3 className="font-display font-black uppercase text-xl flex-1">{p.name}</h3><span className="text-[10px] subhead text-ink-500">confidence: {p.confidence ?? '—'}</span></div>
                <p className="text-sm mt-1">{p.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1">{[p.formality, p.energy, ...(p.tone_traits ?? [])].filter(Boolean).map((t) => <span key={t} className="chip">{t}</span>)}</div>
                {p.sample_paragraph && <blockquote className="mt-2 border-l-4 border-gold pl-3 text-sm italic">{p.sample_paragraph}</blockquote>}
                <button className="btn-ghost mt-3 px-3 py-1.5 text-xs" onClick={() => setForm({ ...empty, profile_id: p.id, name: p.name, self_description: p.self_description ?? '' })}>Refine</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
