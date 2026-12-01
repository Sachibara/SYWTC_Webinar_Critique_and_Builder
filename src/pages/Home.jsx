import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Hammer, Link2, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import Spinner from '@/components/Spinner';
import Notice from '@/components/Notice';
import { APP } from '@/lib/brand';
import Masthead from '@/components/Masthead';

export default function Home({ user }) {
  const [items, setItems] = useState(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const nav = useNavigate();

  useEffect(() => {
    base44.entities.WebinarProject.filter({ created_by_id: user.id, archived: false }, '-updated_date', 50)
      .then(setItems).catch(() => { setItems([]); setError('We could not load your webinars. Refresh to try again.'); });
  }, [user.id]);

  const create = async (mode, link) => {
    setBusy(true); setError(null);
    try {
      const p = await base44.entities.WebinarProject.create({ title: mode === 'build' ? 'New webinar' : 'Webinar critique', mode, messages: [], archived: false, transcript_status: 'none', critique_status: 'none', sections: [] });
      nav(`/webinar/${p.id}${link ? `?url=${encodeURIComponent(link)}` : ''}`);
    } catch { setError('Could not start a new project. Please try again.'); setBusy(false); }
  };
  const archive = async (id) => {
    if (!confirm('Remove this webinar from your list?')) return;
    await base44.entities.WebinarProject.update(id, { archived: true });
    setItems((xs) => xs.filter((x) => x.id !== id));
  };

  return (
    <>
      <Masthead eyebrow="Speak Your Way To Cash® · Virtual Coach" title={APP.name}>
        <p className="max-w-2xl text-base sm:text-lg font-light text-white/90">{APP.tagline} Paste a recording for a full pitch critique, or build your next webinar from scratch with your coach.</p>
      </Masthead>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
            <form className="rounded-brand border border-ink bg-white text-ink p-5" onSubmit={(e) => { e.preventDefault(); create('critique', url.trim()); }}>
              <p className="subhead text-[11px] flex items-center gap-2"><Link2 size={14} aria-hidden="true" /> Critique a recording</p>
              <label htmlFor="rec-url" className="sr-only">Recording link</label>
              <input id="rec-url" className="input mt-3" placeholder="Paste a YouTube, Vimeo or Zoom link" value={url} onChange={(e) => setUrl(e.target.value)} />
              <button className="btn-gold mt-3 w-full" disabled={busy}>Get my critique <ArrowRight size={16} /></button>
              <p className="mt-2 text-[11px] text-ink-500">No link? You can upload the file or paste a transcript on the next screen.</p>
            </form>
            <div className="rounded-brand bg-gold text-ink p-5 flex flex-col">
              <p className="subhead text-[11px] flex items-center gap-2"><Hammer size={14} aria-hidden="true" /> Build a new webinar</p>
              <p className="mt-3 text-sm">Talk it through with your coach. You&apos;ll get a full outline, section-by-section script, transitions and close — written in <b>your</b> voice.</p>
              <button onClick={() => create('build')} className="btn-black mt-auto w-full" disabled={busy}>Start building <ArrowRight size={16} /></button>
            </div>
          </div>

      <section className="py-8">
        <h2 className="text-3xl mb-4">Your webinars</h2>
        {error && <div className="mb-4"><Notice>{error}</Notice></div>}
        {!items ? <Spinner /> : items.length === 0 ? <p className="text-ink-500">Nothing here yet — start with a critique or a new build above.</p> : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <li key={p.id} className="card p-5 flex flex-col">
                <p className="label">{p.mode === 'build' ? 'Builder' : 'Critique'}{p.critique?.overall_score ? ` · ${p.critique.overall_score}/100` : ''}</p>
                <h3 className="font-display font-black uppercase text-2xl mt-1 leading-tight">{p.title}</h3>
                {p.critique?.headline && <p className="mt-2 text-sm text-ink-600 line-clamp-3">{p.critique.headline}</p>}
                <div className="mt-auto pt-4 flex items-center justify-between">
                  <span className="text-xs text-ink-400">Updated {new Date(p.updated_date).toLocaleDateString()}</span>
                  <div className="flex gap-2">
                    <button onClick={() => archive(p.id)} className="btn-ghost px-2 py-1.5" aria-label={`Remove ${p.title}`}><Trash2 size={14} /></button>
                    <Link to={`/webinar/${p.id}`} className="btn-gold px-3 py-1.5">Open <ArrowRight size={14} /></Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
