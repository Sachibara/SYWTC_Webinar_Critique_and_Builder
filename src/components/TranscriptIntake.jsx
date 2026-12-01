import { useState } from 'react';
import { Link2, Upload, FileText, ClipboardPaste } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import Notice from '@/components/Notice';

const MEDIA = 'audio/*,video/*,.mp4,.m4a,.mp3,.wav,.mov,.webm';
const TEXT = '.txt,.vtt,.srt,text/plain';

/** Every way a client can give us their recording: link, media upload, transcript file or paste. */
export default function TranscriptIntake({ initialUrl = '', busy, onStart, status, error }) {
  const [tab, setTab] = useState('link');
  const [url, setUrl] = useState(initialUrl);
  const [text, setText] = useState('');
  const [uploadErr, setUploadErr] = useState(null);
  const [uploading, setUploading] = useState(false);

  const uploadMedia = async (file) => {
    if (!file) return;
    setUploadErr(null); setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      await onStart({ file_uri });
    } catch { setUploadErr('Upload failed. Large recordings can take a while — try the audio-only file (M4A/MP3), or paste the transcript.'); }
    finally { setUploading(false); }
  };
  const loadText = async (file) => { if (file) await onStart({ transcript_text: await file.text() }); };

  const tabs = [['link', 'Paste a link', Link2], ['media', 'Upload recording', Upload], ['file', 'Upload transcript', FileText], ['paste', 'Paste transcript', ClipboardPaste]];
  return (
    <div className="card p-5 sm:p-6 max-w-3xl mx-auto">
      <p className="subhead text-gold-600">Step 1</p>
      <h2 className="text-4xl mt-1">Give me your recording</h2>
      <p className="text-sm text-ink-600 mt-2">I&apos;ll get the transcript, then critique your whole pitch using the Millions From The Stage® method. Only use recordings you own or have permission to use.</p>
      <div className="mt-4 flex flex-wrap gap-1 border-b border-ink-100" role="tablist">
        {tabs.map(([k, l, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-3 py-2 text-sm inline-flex items-center gap-1.5 ${tab === k ? 'border-b-2 border-gold font-semibold' : 'text-ink-500'}`}><Icon size={14} />{l}</button>
        ))}
      </div>
      <div className="pt-4 space-y-3">
        {tab === 'link' && (
          <form className="flex flex-col sm:flex-row gap-2" onSubmit={(e) => { e.preventDefault(); onStart({ url }); }}>
            <label htmlFor="intake-url" className="sr-only">Recording link</label>
            <input id="intake-url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…  ·  https://vimeo.com/…  ·  Zoom link" required />
            <button className="btn-gold shrink-0" disabled={busy || !url.trim()}>Get transcript</button>
          </form>
        )}
        {tab === 'media' && (
          <div>
            <label className="btn-gold cursor-pointer"><Upload size={16} />{uploading ? 'Uploading…' : 'Choose audio or video file'}
              <input type="file" accept={MEDIA} className="sr-only" disabled={busy || uploading} onChange={(e) => uploadMedia(e.target.files?.[0])} />
            </label>
            <p className="text-xs text-ink-500 mt-2">Tip: audio-only files (M4A/MP3) upload much faster. Long recordings take a few minutes to transcribe — you can leave this page and come back.</p>
          </div>
        )}
        {tab === 'file' && (
          <div>
            <label className="btn-gold cursor-pointer"><FileText size={16} /> Choose .vtt, .srt or .txt
              <input type="file" accept={TEXT} className="sr-only" disabled={busy} onChange={(e) => loadText(e.target.files?.[0])} />
            </label>
            <p className="text-xs text-ink-500 mt-2">Zoom: Recordings → your meeting → download “Audio Transcript”. YouTube Studio and Vimeo also let you download captions.</p>
          </div>
        )}
        {tab === 'paste' && (
          <form onSubmit={(e) => { e.preventDefault(); onStart({ transcript_text: text }); }} className="space-y-2">
            <label htmlFor="intake-text" className="sr-only">Transcript</label>
            <textarea id="intake-text" className="input min-h-[180px]" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the full transcript (or at least the full pitch)…" />
            <button className="btn-gold" disabled={busy || text.trim().length < 300}>Use this transcript</button>
          </form>
        )}
        {status === 'fetching' && <Notice kind="info">Getting your transcript…</Notice>}
        {status === 'processing' && <Notice kind="info">Transcribing your recording. This usually takes a few minutes for a long webinar — this page checks automatically.</Notice>}
        {(error || uploadErr) && <Notice>{error || uploadErr}</Notice>}
      </div>
    </div>
  );
}
