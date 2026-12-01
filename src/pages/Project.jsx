import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Copy, Download, Printer, MessageSquare, LayoutList, Play, RotateCcw } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import ChatPanel from '@/components/ChatPanel';
import TranscriptIntake from '@/components/TranscriptIntake';
import CritiqueReport from '@/components/CritiqueReport';
import SectionsEditor from '@/components/SectionsEditor';
import VoicePicker from '@/components/VoicePicker';
import Spinner from '@/components/Spinner';
import Notice from '@/components/Notice';
import { callFunction } from '@/lib/api';
import { critiqueToMarkdown, scriptToMarkdown } from '@/lib/webinar';
import { download, copyText, safeFile } from '@/lib/export';

export default function Project({ user }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [project, setProject] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [optimistic, setOptimistic] = useState(null);
  const [rewriting, setRewriting] = useState(null);
  const [progress, setProgress] = useState(null);
  const [mobileView, setMobileView] = useState('main');
  const [flash, setFlash] = useState(null);
  const autoStarted = useRef(false);

  useEffect(() => { base44.entities.WebinarProject.get(id).then(setProject).catch(() => setError('We could not open this webinar. It may have been removed.')); }, [id]);

  // ---- transcript ----
  const startTranscript = useCallback(async (payload) => {
    setError(null); setBusy(true);
    setProject((p) => ({ ...p, transcript_status: payload.url ? 'fetching' : 'processing' }));
    try {
      const r = await callFunction('transcribeRecording', { action: 'start', project_id: id, ...payload });
      setProject(r.project);
      if (r.status === 'failed') setError(r.error);
    } catch (e) { setError(e.message); setProject((p) => ({ ...p, transcript_status: 'failed' })); }
    finally { setBusy(false); }
  }, [id]);

  useEffect(() => {
    const u = params.get('url');
    if (project && u && !autoStarted.current && project.transcript_status === 'none') { autoStarted.current = true; startTranscript({ url: u }); }
  }, [project, params, startTranscript]);

  useEffect(() => {
    if (project?.transcript_status !== 'processing' || !project.transcription_job) return;
    const t = setInterval(async () => {
      try { const r = await callFunction('transcribeRecording', { action: 'poll', project_id: id }); setProject(r.project); if (r.status === 'failed') setError(r.error); } catch { /* keep polling */ }
    }, 15000);
    return () => clearInterval(t);
  }, [project?.transcript_status, project?.transcription_job, id]);

  // ---- critique (map/reduce loop with visible progress) ----
  const runCritique = useCallback(async (reset = false) => {
    setError(null); setBusy(true);
    try {
      let r = reset ? await callFunction('webinarCritique', { project_id: id, step: 'reset' }) : { next: 'map' };
      if (r.project) setProject(r.project);
      while (r.next === 'map') {
        r = await callFunction('webinarCritique', { project_id: id, step: 'map' });
        setProject(r.project); setProgress({ done: r.done, total: r.total + 1, label: `Analysing part ${r.done} of ${r.total}` });
      }
      setProgress((p) => ({ ...(p ?? {}), label: 'Writing your full critique…' }));
      r = await callFunction('webinarCritique', { project_id: id, step: 'reduce' });
      setProject(r.project);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); setProgress(null); }
  }, [id]);

  // ---- chat / builder ----
  const send = useCallback(async (message) => {
    setBusy(true); setError(null); setOptimistic(message);
    try { const r = await callFunction('webinarCoach', { project_id: id, message }); setProject(r.project); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); setOptimistic(null); }
  }, [id]);

  const rewrite = async (key, instructions) => {
    setRewriting(key); setError(null);
    try { const r = await callFunction('writeSection', { project_id: id, key, instructions }); setProject(r.project); }
    catch (e) { setError(e.message); }
    finally { setRewriting(null); }
  };
  const saveSection = async (key, data) => {
    const sections = (project.sections ?? []).map((s) => (s.key === key ? { ...s, ...data, updated_at: new Date().toISOString(), edited_by_client: true } : s));
    setProject(await base44.entities.WebinarProject.update(id, { sections }));
  };
  const setVoice = async (voice_profile_id) => setProject(await base44.entities.WebinarProject.update(id, { voice_profile_id }));

  if (error && !project) return <div className="mx-auto max-w-3xl p-6"><Notice>{error}</Notice><Link to="/" className="btn-ghost mt-4">Back</Link></div>;
  if (!project) return <div className="p-10 grid place-items-center"><Spinner /></div>;

  const isBuild = project.mode === 'build';
  const md = () => (isBuild ? scriptToMarkdown(project) : critiqueToMarkdown(project));
  const messages = optimistic ? [...(project.messages ?? []), { role: 'user', content: optimistic }] : project.messages ?? [];
  const hasTranscript = project.transcript_status === 'ready';
  const showChat = isBuild || project.critique;

  const Toolbar = () => (
    <div className="flex gap-1 no-print">
      <button onClick={async () => setFlash((await copyText(md())) ? 'Copied to clipboard' : 'Copy failed — use Download')} className="btn-ghost px-2 py-1.5" aria-label="Copy"><Copy size={15} /></button>
      <button onClick={() => download(`${safeFile(project.title)}.md`, md())} className="btn-ghost px-2 py-1.5" aria-label="Download"><Download size={15} /></button>
      <button onClick={() => window.print()} className="btn-ghost px-2 py-1.5" aria-label="Print or save as PDF"><Printer size={15} /></button>
    </div>
  );

  const main = isBuild ? (
    <div className="space-y-4">
      <VoicePicker user={user} value={project.voice_profile_id} onChange={setVoice} />
      <SectionsEditor sections={project.sections} onRewrite={rewrite} onSave={saveSection} rewriting={rewriting} />
    </div>
  ) : !hasTranscript ? (
    <TranscriptIntake initialUrl={project.source?.url || params.get('url') || ''} busy={busy || ['fetching', 'processing'].includes(project.transcript_status)} onStart={startTranscript} status={project.transcript_status} error={project.transcript_status === 'failed' ? project.transcript_error || error : null} />
  ) : !project.critique ? (
    <div className="card p-6 max-w-3xl mx-auto text-center">
      <p className="subhead text-gold-600">Step 2</p>
      <h2 className="text-4xl mt-1">Transcript ready</h2>
      <p className="text-sm text-ink-600 mt-2">{project.transcript_meta?.source}{project.transcript_meta?.duration_sec ? ` · ${Math.round(project.transcript_meta.duration_sec / 60)} min` : ''} · {(project.transcript_meta?.chars ?? 0).toLocaleString()} characters</p>
      {progress || project.critique_status === 'analyzing' ? (
        <div className="mt-6 text-left">
          <Spinner label={progress?.label ?? 'Analysing…'} />
          <div className="mt-2 h-2 rounded-full bg-ink-100"><div className="h-2 rounded-full bg-gold transition-all" style={{ width: `${progress ? (progress.done / progress.total) * 100 : 10}%` }} /></div>
          {!busy && <button className="btn-gold mt-4" onClick={() => runCritique(false)}><Play size={16} />Resume critique</button>}
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button className="btn-gold text-base px-6 py-3" onClick={() => runCritique(false)} disabled={busy}><Play size={18} />Critique my pitch</button>
          <button className="btn-ghost" onClick={() => setProject({ ...project, transcript_status: 'none' })}>Use a different recording</button>
        </div>
      )}
      {error && <div className="mt-4 text-left"><Notice>{error}</Notice></div>}
    </div>
  ) : (
    <>
      <CritiqueReport critique={project.critique} />
      <div className="mt-6 no-print"><button className="btn-ghost" onClick={() => runCritique(true)} disabled={busy}><RotateCcw size={14} />Re-run critique</button></div>
    </>
  );

  return (
    <div className="py-2">
      <div className="flex items-center gap-3 py-3 no-print">
        <Link to="/" className="btn-ghost px-2 py-1.5" aria-label="Back to my webinars"><ArrowLeft size={16} /></Link>
        <h1 className="text-2xl sm:text-3xl truncate">{project.title}</h1>
        <span className="subhead text-[10px] bg-gold px-2 py-1 rounded">{isBuild ? 'Builder' : 'Critique'}</span>
        <div className="ml-auto">{(isBuild || project.critique) && <Toolbar />}</div>
      </div>
      {flash && <div className="px-4 sm:px-0 mb-3"><Notice kind="info" onClose={() => setFlash(null)}>{flash}</Notice></div>}

      {showChat ? (
        <>
          <div className="md:hidden flex border-y border-ink-100 no-print" role="tablist">
            {[['chat', 'Coach', MessageSquare], ['main', isBuild ? 'Script' : 'Critique', LayoutList]].map(([k, l, Icon]) => (
              <button key={k} role="tab" aria-selected={mobileView === k} onClick={() => setMobileView(k)} className={`flex-1 py-2.5 text-sm inline-flex items-center justify-center gap-1.5 ${mobileView === k ? 'border-b-2 border-gold font-semibold' : 'text-ink-500'}`}><Icon size={15} />{l}</button>
            ))}
          </div>
          <div className="grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-0 md:gap-4">
            <div className={`card h-[70dvh] min-h-[460px]  no-print ${mobileView === 'chat' ? '' : 'hidden md:block'}`}>
              <ChatPanel messages={messages} onSend={send} busy={busy && !!optimistic} error={error} onDismissError={() => setError(null)}
                suggested={project.messages?.length ? project.suggested_replies : isBuild ? ['I want to sell my $2,000 group program on a 90-minute webinar', 'Help me pick a webinar topic', 'Here’s my offer and audience…'] : ['How do I fix my close?', 'Rewrite my transition in my words', 'What should I change first?']}
                placeholder={isBuild ? 'Tell your coach about your webinar…' : 'Ask about your critique…'}
                emptyState={<div className="max-w-md mx-auto text-center py-6"><p className="subhead text-gold-600">{isBuild ? "Let's build it" : 'Questions?'}</p><h2 className="text-3xl mt-2">{isBuild ? 'What are you selling, and to whom?' : 'Ask me anything about your critique'}</h2><p className="mt-2 text-sm text-ink-600">{isBuild ? 'Talk or type. I’ll ask one question at a time and draft each section as we go — in your voice.' : 'I can rewrite any part of your pitch in your own words.'}</p></div>} />
            </div>
            <div className={`card md:h-[70dvh] md:min-h-[460px] overflow-y-auto p-4 sm:p-5  ${mobileView === 'main' ? '' : 'hidden md:block'}`}>
              {main}
            </div>
          </div>
        </>
      ) : <div className="px-4 sm:px-0 py-4">{main}</div>}
    </div>
  );
}
