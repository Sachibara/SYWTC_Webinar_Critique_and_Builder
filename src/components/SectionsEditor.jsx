import { useState } from 'react';
import { ChevronDown, Pencil, RefreshCw, RotateCcw, Save, X } from 'lucide-react';
import Markdown from '@/components/Markdown';
import Spinner from '@/components/Spinner';
import { BUILDER_SECTIONS } from '@/lib/webinar';

/** Section-by-section script: revise one section without restarting the whole webinar. */
export default function SectionsEditor({ sections = [], onRewrite, onSave, rewriting }) {
  const by = Object.fromEntries(sections.map((s) => [s.key, s]));
  const total = sections.reduce((n, s) => n + (Number(s.minutes) || 0), 0);
  const done = BUILDER_SECTIONS.filter(([k]) => by[k]?.script).length;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <span><b>{done}</b> of {BUILDER_SECTIONS.length} sections scripted</span>
        <span className="text-ink-500">~{total} min</span>
      </div>
      <div className="h-1.5 rounded-full bg-ink-100"><div className="h-1.5 rounded-full bg-gold" style={{ width: `${(done / BUILDER_SECTIONS.length) * 100}%` }} /></div>
      <ul className="space-y-2">
        {BUILDER_SECTIONS.map(([key, label]) => <SectionItem key={key} k={key} label={label} s={by[key]} onRewrite={onRewrite} onSave={onSave} busy={rewriting === key} anyBusy={!!rewriting} />)}
      </ul>
    </div>
  );
}

function SectionItem({ k, label, s, onRewrite, onSave, busy, anyBusy }) {
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState('');
  const [edit, setEdit] = useState(null);
  return (
    <li className={`rounded-brand border ${s?.script ? 'border-ink' : 'border-ink-100'}`}>
      <button className="w-full flex items-center gap-2 px-3 py-2.5 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`h-2.5 w-2.5 rounded-full ${s?.script ? 'bg-gold' : s?.outline ? 'bg-ink-300' : 'bg-ink-100'}`} aria-hidden="true" />
        <span className="flex-1 text-sm font-medium">{label}</span>
        {s?.minutes ? <span className="text-xs text-ink-500">{s.minutes} min</span> : null}
        <ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="border-t border-ink-100 px-3 py-3 space-y-3">
          {busy && <Spinner label="Rewriting this section in your voice…" />}
          {edit ? (
            <div className="space-y-2">
              <label className="label" htmlFor={`o-${k}`}>Outline</label>
              <textarea id={`o-${k}`} className="input min-h-[90px]" value={edit.outline} onChange={(e) => setEdit({ ...edit, outline: e.target.value })} />
              <label className="label" htmlFor={`s-${k}`}>Script</label>
              <textarea id={`s-${k}`} className="input min-h-[220px]" value={edit.script} onChange={(e) => setEdit({ ...edit, script: e.target.value })} />
              <div className="flex gap-2">
                <button className="btn-gold px-3 py-1.5" onClick={async () => { await onSave(k, edit); setEdit(null); }}><Save size={14} />Save</button>
                <button className="btn-ghost px-3 py-1.5" onClick={() => setEdit(null)}><X size={14} />Cancel</button>
              </div>
            </div>
          ) : (
            <>
              {s?.coach_note && <p className="text-xs rounded bg-gold-50 border border-gold-200 px-2 py-1.5"><b>Coach:</b> {s.coach_note}</p>}
              {s?.outline ? <Markdown>{s.outline}</Markdown> : <p className="text-sm text-ink-400">Not drafted yet.</p>}
              {s?.script && <div className="rounded bg-ink-50 p-3"><p className="label mb-1">Script</p><Markdown>{s.script}</Markdown></div>}
              {s?.engagement_prompts?.length > 0 && <p className="text-xs text-ink-600"><b>Engagement prompts:</b> {s.engagement_prompts.join(' · ')}</p>}
            </>
          )}
          {!edit && (
            <form className="flex flex-col sm:flex-row gap-2" onSubmit={(e) => { e.preventDefault(); onRewrite(k, ask); setAsk(''); }}>
              <label htmlFor={`ask-${k}`} className="sr-only">How should this section change?</label>
              <input id={`ask-${k}`} className="input" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={s?.script ? 'e.g. make it shorter and add a story about my first client' : 'Anything specific for this section? (optional)'} />
              <div className="flex gap-2 shrink-0">
                <button className="btn-black px-3 py-2" disabled={anyBusy}><RefreshCw size={14} />{s?.script ? 'Rewrite' : 'Draft'}</button>
                {s?.script && <button type="button" className="btn-ghost px-3 py-2" onClick={() => setEdit({ outline: s.outline ?? '', script: s.script ?? '' })} aria-label={`Edit ${label}`}><Pencil size={14} /></button>}
                {s?.versions?.length > 0 && <button type="button" className="btn-ghost px-3 py-2" title="Restore previous version" onClick={() => { const v = s.versions.at(-1); onSave(k, { outline: v.outline, script: v.script, versions: s.versions.slice(0, -1) }); }} aria-label="Restore previous version"><RotateCcw size={14} /></button>}
              </div>
            </form>
          )}
        </div>
      )}
    </li>
  );
}
