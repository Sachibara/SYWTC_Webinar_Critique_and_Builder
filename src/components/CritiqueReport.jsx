import Markdown from '@/components/Markdown';
import { CRITIQUE_DIMENSIONS, dimLabel } from '@/lib/webinar';

const bar = (s) => (s >= 8 ? 'bg-green-700' : s >= 5 ? 'bg-gold' : 'bg-red-600');

export default function CritiqueReport({ critique: c }) {
  if (!c) return null;
  const dims = [...(c.dimensions ?? [])].sort((a, b) => CRITIQUE_DIMENSIONS.findIndex((d) => d[0] === a.key) - CRITIQUE_DIMENSIONS.findIndex((d) => d[0] === b.key));
  return (
    <article className="space-y-6">
      <header className="pattern-band rounded-brand bg-ink text-white p-5 sm:p-6 flex flex-col sm:flex-row gap-5 sm:items-center">
        <div className="shrink-0 grid place-items-center h-28 w-28 rounded-full border-4 border-gold">
          <div className="text-center"><p className="font-display font-black text-5xl leading-none text-gold">{c.overall_score}</p><p className="subhead text-[9px] text-white/70">out of 100</p></div>
        </div>
        <div>
          <p className="subhead text-gold text-[11px]">Your coach&apos;s verdict</p>
          <h2 className="text-3xl sm:text-4xl mt-1 text-white">{c.headline}</h2>
        </div>
      </header>

      <Markdown className="text-[15px]">{c.summary}</Markdown>

      {c.top_three_fixes?.length > 0 && (
        <section className="rounded-brand bg-gold p-5">
          <h3 className="font-display font-black uppercase text-2xl">Top three fixes</h3>
          <ol className="mt-2 space-y-1.5 list-decimal ml-5 text-sm">{c.top_three_fixes.map((f) => <li key={f}>{f}</li>)}</ol>
        </section>
      )}

      <section aria-label="Scores by area" className="grid gap-2">
        {dims.map((d) => (
          <a key={d.key} href={`#dim-${d.key}`} className="grid grid-cols-[1fr_auto] sm:grid-cols-[240px_1fr_auto] items-center gap-3 text-sm hover:bg-ink-50 rounded px-1">
            <span>{dimLabel(d.key)}</span>
            <span className="hidden sm:block h-2 rounded-full bg-ink-100"><span className={`block h-2 rounded-full ${bar(d.score)}`} style={{ width: `${d.score * 10}%` }} /></span>
            <span className="font-semibold tabular-nums">{d.score}/10</span>
          </a>
        ))}
      </section>

      {c.theory_of_the_sale_detected && <p className="text-sm"><b>Theory of the Sale℠ I heard:</b> {c.theory_of_the_sale_detected}</p>}

      {dims.map((d) => (
        <section key={d.key} id={`dim-${d.key}`} className="card p-5 scroll-mt-20">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display font-black uppercase text-2xl">{dimLabel(d.key)}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold text-white ${bar(d.score)} ${d.score >= 5 && d.score < 8 ? '!text-ink' : ''}`}>{d.score}/10</span>
          </div>
          <dl className="mt-3 grid gap-3 text-sm">
            <div><dt className="label">What worked</dt><dd>{d.what_worked}</dd></div>
            <div><dt className="label">Needs improvement</dt><dd>{d.needs_improvement}</dd></div>
            <div><dt className="label">Why it matters</dt><dd>{d.why_it_matters}</dd></div>
            {d.evidence?.length > 0 && (
              <div><dt className="label">From your recording</dt><dd><ul className="space-y-1 mt-1">{d.evidence.map((e, i) => <li key={i} className="text-ink-700"><span className="font-mono text-xs bg-ink-50 rounded px-1 mr-1">{e.timestamp || '—'}</span>“{e.quote}”</li>)}</ul></dd></div>
            )}
            {d.suggestions?.length > 0 && <div><dt className="label">Do this</dt><dd><ul className="list-disc ml-5 space-y-1">{d.suggestions.map((s) => <li key={s}>{s}</li>)}</ul></dd></div>}
            {d.example_rewrite && <div><dt className="label">Try it like this (in your words)</dt><dd><blockquote className="border-l-4 border-gold pl-3 italic whitespace-pre-wrap">{d.example_rewrite}</blockquote></dd></div>}
          </dl>
        </section>
      ))}

      {(c.rewritten_transition || c.rewritten_close) && (
        <section className="grid md:grid-cols-2 gap-4">
          {c.rewritten_transition && <div className="card p-5"><h3 className="font-display font-black uppercase text-xl">Rewritten transition</h3><p className="mt-2 text-sm whitespace-pre-wrap">{c.rewritten_transition}</p></div>}
          {c.rewritten_close && <div className="card p-5"><h3 className="font-display font-black uppercase text-xl">Rewritten close</h3><p className="mt-2 text-sm whitespace-pre-wrap">{c.rewritten_close}</p></div>}
        </section>
      )}

      {c.structure_timeline?.length > 0 && (
        <section><h3 className="font-display font-black uppercase text-2xl">How your webinar flowed</h3>
          <ol className="mt-2 border-l-2 border-gold ml-2 space-y-2">{c.structure_timeline.map((t, i) => <li key={i} className="pl-3 text-sm"><span className="font-mono text-xs bg-ink-50 rounded px-1 mr-1">{t.timestamp}</span><b>{t.section}</b>{t.note ? ` — ${t.note}` : ''}</li>)}</ol>
        </section>
      )}

      {c.next_action && <section className="rounded-brand border-2 border-ink p-5"><p className="subhead text-[11px]">Act Your Way to Cash® — today</p><p className="mt-1 text-base font-medium">{c.next_action}</p></section>}

      <footer className="text-xs text-ink-500 space-y-1">
        {c.citations?.length > 0 && <p>Grounded in: {c.citations.map((x) => `[${x.ref}] ${x.source}${x.section ? ` — ${x.section}` : ''}`).join('; ')}</p>}
        {c.limitations && <p>Limitations: {c.limitations}</p>}
        <p>AI coaching based on the Speak Your Way To Cash® methodology. It is not a personal message from the founder. Generated {c.generated_at ? new Date(c.generated_at).toLocaleString() : ''}.</p>
      </footer>
    </article>
  );
}
