import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, SendHorizontal } from 'lucide-react';
import Markdown from '@/components/Markdown';
import Notice from '@/components/Notice';
import useSpeech from '@/hooks/useSpeech';

/**
 * Conversational surface shared by the SYWTC coaches: talk (voice) or type, tap suggested replies,
 * paste links. Messages: [{ role: 'user'|'assistant', content, citations? }]
 */
export default function ChatPanel({ messages = [], suggested = [], onSend, busy, busyLabel = 'Your coach is thinking…', placeholder, emptyState, error, onDismissError }) {
  const [draft, setDraft] = useState('');
  const endRef = useRef(null);
  const taRef = useRef(null);
  const speech = useSpeech({ onFinal: (t) => setDraft((d) => (d ? `${d} ${t}` : t)) });

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages.length, busy]);
  useEffect(() => {
    const ta = taRef.current; if (!ta) return;
    ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 200) + 'px';
  }, [draft]);

  const send = (text) => {
    const t = (text ?? draft).trim();
    if (!t || busy) return;
    if (speech.listening) speech.stop();
    onSend(t);
    setDraft('');
  };

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label="Conversation with your coach">
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-4" aria-live="polite">
        {!messages.length && emptyState}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] sm:max-w-[80%] rounded-2xl px-4 py-3 ${m.role === 'user' ? 'bg-ink text-white rounded-br-sm' : 'bg-ink-50 border border-ink-100 rounded-bl-sm'}`}>
              {m.role === 'user' ? <p className="whitespace-pre-wrap text-sm">{m.content}</p> : <Markdown>{m.content}</Markdown>}
              {m.citations?.length > 0 && (
                <details className="mt-2 text-[11px] text-ink-500">
                  <summary className="cursor-pointer select-none">Grounded in {m.citations.length} SYWTC source{m.citations.length > 1 ? 's' : ''}</summary>
                  <ul className="mt-1 space-y-0.5">
                    {m.citations.map((c) => <li key={c.ref}><b>[{c.ref}]</b> {c.source}{c.section ? ` — ${c.section}` : ''}{c.page ? `, p.${c.page}` : ''}</li>)}
                  </ul>
                </details>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start"><div className="rounded-2xl rounded-bl-sm bg-ink-50 border border-ink-100 px-4 py-3 text-sm text-ink-500 inline-flex items-center gap-2">
            <span className="flex gap-1" aria-hidden="true">{[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 rounded-full bg-gold animate-bounce" style={{ animationDelay: `${d * 120}ms` }} />)}</span>{busyLabel}
          </div></div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-ink-100 bg-white px-3 sm:px-5 py-3 space-y-2">
        {error && <Notice onClose={onDismissError}>{error}</Notice>}
        {speech.error && <Notice kind="info">{speech.error}</Notice>}
        {!busy && suggested?.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Suggested replies">
            {suggested.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2">
          <label htmlFor="composer" className="sr-only">Message your coach</label>
          <textarea
            id="composer" ref={taRef} rows={1} value={speech.listening && speech.interim ? `${draft} ${speech.interim}`.trim() : draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={speech.listening ? 'Listening… talk naturally, tap the mic to stop' : placeholder}
            className="input resize-none py-2.5 min-h-[44px]"
          />
          {speech.supported && (
            <button type="button" onClick={speech.listening ? speech.stop : speech.start}
              className={`btn h-11 w-11 p-0 shrink-0 ${speech.listening ? 'bg-red-600 text-white animate-pulse' : 'btn-ghost'}`}
              aria-pressed={speech.listening} aria-label={speech.listening ? 'Stop voice input' : 'Talk to your coach'}>
              {speech.listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
          )}
          <button type="submit" disabled={busy || !draft.trim()} className="btn-gold h-11 w-11 p-0 shrink-0" aria-label="Send">
            <SendHorizontal size={18} />
          </button>
        </form>
        <p className="text-[11px] text-ink-400">Enter to send · Shift+Enter for a new line{speech.supported ? ' · Tap the mic to talk' : ''}</p>
      </div>
    </section>
  );
}
