/**
 * Recording → transcript pipeline. Provider order:
 *   YouTube : 1) public caption track (no key)  2) SUPADATA_API_KEY transcript API (optional)
 *   Vimeo   : 1) public player text tracks       2) VIMEO_ACCESS_TOKEN texttracks API (company-owned videos)
 *   Zoom    : share pages need the owner's sign-in/passcode, so clients upload the MP4/M4A or the
 *             Zoom transcript (.vtt). Public direct-download links go to AssemblyAI.
 *   Files / direct media URLs : ASSEMBLYAI_API_KEY (async job, polled by the client)
 *   Pasted or uploaded transcript text (TXT/VTT/SRT): always available.
 * Nothing here fabricates text: every failure returns a typed error the UI explains to the client.
 */
export type Platform = 'youtube' | 'vimeo' | 'zoom' | 'direct_media' | 'unknown';

export interface Segment { start: number; end?: number; text: string }
export interface TranscriptResult { text: string; segments: Segment[]; source: string; language?: string; duration_sec?: number }
export class TranscriptError extends Error {
  constructor(public code: 'unsupported_url' | 'no_captions' | 'private_or_blocked' | 'needs_upload' | 'provider_not_configured' | 'provider_error' | 'too_short', message: string) { super(message); }
}

export function detectPlatform(raw: string): { platform: Platform; id?: string; hash?: string; url: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { platform: 'unknown', url: raw }; }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  if (host === 'youtu.be') return { platform: 'youtube', id: u.pathname.slice(1).split('/')[0], url: u.href };
  if (host.endsWith('youtube.com')) {
    const id = u.searchParams.get('v') || u.pathname.match(/\/(?:live|shorts|embed)\/([\w-]{6,})/)?.[1];
    return { platform: 'youtube', id: id ?? undefined, url: u.href };
  }
  if (host.endsWith('vimeo.com')) {
    const m = u.pathname.match(/(?:\/video)?\/(\d+)(?:\/([0-9a-f]+))?/);
    return { platform: 'vimeo', id: m?.[1], hash: m?.[2] || u.searchParams.get('h') || undefined, url: u.href };
  }
  if (host.endsWith('zoom.us') || host.endsWith('zoom.com')) return { platform: 'zoom', url: u.href };
  if (/\.(mp4|m4a|mp3|wav|webm|mov|aac|ogg)(\?|$)/i.test(u.pathname)) return { platform: 'direct_media', url: u.href };
  return { platform: 'unknown', url: u.href };
}

export const fmtTime = (s: number) => {
  const t = Math.max(0, Math.floor(s)); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(sec).padStart(2, '0')}`;
};

/** Merges caption fragments into ~20–40s paragraphs with a leading [m:ss] timestamp. */
export function segmentsToText(segs: Segment[], windowSec = 30): string {
  const out: string[] = []; let cur: Segment | null = null;
  for (const s of segs) {
    const t = s.text.replace(/\s+/g, ' ').trim(); if (!t) continue;
    if (!cur || s.start - cur.start > windowSec) { if (cur) out.push(`[${fmtTime(cur.start)}] ${cur.text}`); cur = { start: s.start, text: t }; }
    else cur.text += ' ' + t;
  }
  if (cur) out.push(`[${fmtTime(cur.start)}] ${cur.text}`);
  return out.join('\n');
}

function vttTime(s: string): number { const p = s.trim().replace(',', '.').split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }

/** Parses WEBVTT or SRT into segments (keeps timestamps). */
export function parseCaptions(text: string): Segment[] {
  const segs: Segment[] = [];
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
  for (const b of blocks) {
    const lines = b.split('\n');
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, z] = lines[i].split('-->');
    const body = lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (body && segs[segs.length - 1]?.text !== body) segs.push({ start: vttTime(a), end: vttTime(z.split(' ').filter(Boolean)[0]), text: body });
  }
  return segs;
}

export function looksLikeCaptions(text: string): boolean { return /-->/.test(text) && /\d{1,2}:\d{2}/.test(text); }

export function fromPastedText(text: string): TranscriptResult {
  const t = (text || '').trim();
  if (t.length < 300) throw new TranscriptError('too_short', 'That transcript is too short to critique. Paste the full webinar transcript (or at least the full pitch).');
  if (looksLikeCaptions(t)) {
    const segments = parseCaptions(t);
    return { text: segmentsToText(segments), segments, source: 'Uploaded caption file', duration_sec: segments.at(-1)?.end };
  }
  return { text: t, segments: [], source: 'Pasted transcript' };
}

const UA = { 'user-agent': 'Mozilla/5.0 (compatible; SYWTC-Webinar-Coach/1.0)', 'accept-language': 'en-US,en;q=0.9' };

/** YouTube public captions via the watch page's caption track list (best effort, no API key). */
export async function youtubeCaptions(id: string, f: typeof fetch): Promise<TranscriptResult> {
  const page = await f(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}&hl=en`, { headers: UA });
  if (!page.ok) throw new TranscriptError('private_or_blocked', 'YouTube did not let us open that video.');
  const html = await page.text();
  const m = html.match(/ytInitialPlayerResponse\s*=\s*(\{.+?\})\s*;\s*(?:var\s|<\/script>)/s);
  if (!m) throw new TranscriptError('private_or_blocked', 'We could not read that YouTube video. It may be private, age-restricted or members-only.');
  const player = JSON.parse(m[1]);
  const status = player?.playabilityStatus?.status;
  if (status && status !== 'OK') throw new TranscriptError('private_or_blocked', `YouTube says this video is not publicly playable (${status.toLowerCase()}).`);
  const tracks: any[] = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  if (!tracks.length) throw new TranscriptError('no_captions', 'This YouTube video has no captions we can read.');
  const pick = tracks.find((t) => t.languageCode?.startsWith('en') && t.kind !== 'asr') ?? tracks.find((t) => t.languageCode?.startsWith('en')) ?? tracks[0];
  const cap = await f(`${pick.baseUrl}&fmt=json3`, { headers: UA });
  if (!cap.ok) throw new TranscriptError('no_captions', 'YouTube would not return the caption track.');
  const raw = await cap.text();
  if (!raw.trim()) throw new TranscriptError('no_captions', 'YouTube returned an empty caption track.');
  const segments = parseJson3(JSON.parse(raw));
  if (!segments.length) throw new TranscriptError('no_captions', 'The caption track was empty.');
  const dur = Number(player?.videoDetails?.lengthSeconds) || segments.at(-1)?.end;
  return { text: segmentsToText(segments), segments, source: `YouTube captions (${pick.kind === 'asr' ? 'auto-generated' : 'creator'}, ${pick.languageCode})`, language: pick.languageCode, duration_sec: dur };
}

export function parseJson3(j: any): Segment[] {
  return (j?.events ?? [])
    .filter((e: any) => e.segs)
    .map((e: any) => ({ start: (e.tStartMs ?? 0) / 1000, end: ((e.tStartMs ?? 0) + (e.dDurationMs ?? 0)) / 1000, text: e.segs.map((s: any) => s.utf8 ?? '').join('').replace(/\n/g, ' ').trim() }))
    .filter((s: Segment) => s.text);
}

/** Optional paid fallback for YouTube (and other social URLs): Supadata transcript API. */
export async function supadataTranscript(url: string, key: string, f: typeof fetch, base = 'https://api.supadata.ai/v1'): Promise<TranscriptResult> {
  const r = await f(`${base}/transcript?url=${encodeURIComponent(url)}&lang=en`, { headers: { 'x-api-key': key } });
  if (!r.ok) throw new TranscriptError('provider_error', `The transcript service could not process that link (${r.status}).`);
  const j: any = await r.json();
  if (j.jobId && !j.content) throw new TranscriptError('provider_error', 'The transcript service queued this video; try again in a minute.');
  const segments: Segment[] = Array.isArray(j.content)
    ? j.content.map((c: any) => ({ start: (c.offset ?? 0) / 1000, end: ((c.offset ?? 0) + (c.duration ?? 0)) / 1000, text: c.text ?? '' }))
    : [];
  const text = segments.length ? segmentsToText(segments) : String(j.content ?? '');
  if (!text.trim()) throw new TranscriptError('no_captions', 'No transcript was available for that video.');
  return { text, segments, source: 'Supadata transcript API', language: j.lang };
}

/** Vimeo public text tracks via the player config (works for public and hash-unlisted videos with captions). */
export async function vimeoCaptions(id: string, hash: string | undefined, f: typeof fetch, token?: string): Promise<TranscriptResult> {
  let tracks: { url: string; lang?: string }[] = [];
  const cfg = await f(`https://player.vimeo.com/video/${id}/config${hash ? `?h=${hash}` : ''}`, { headers: { ...UA, referer: 'https://vimeo.com/' } });
  if (cfg.ok) {
    const j: any = await cfg.json();
    tracks = (j?.request?.text_tracks ?? []).map((t: any) => ({ url: t.url?.startsWith('http') ? t.url : `https://player.vimeo.com${t.url}`, lang: t.lang }));
  }
  if (!tracks.length && token) {
    const r = await f(`https://api.vimeo.com/videos/${id}/texttracks`, { headers: { authorization: `bearer ${token}` } });
    if (r.ok) tracks = ((await r.json()) as any).data?.map((t: any) => ({ url: t.link, lang: t.language })) ?? [];
  }
  if (!tracks.length) throw new TranscriptError(cfg.ok ? 'no_captions' : 'private_or_blocked', cfg.ok ? 'This Vimeo video has no captions. Upload the video file or its transcript instead.' : 'Vimeo did not let us open that video (it may be private or domain-restricted).');
  const pick = tracks.find((t) => t.lang?.startsWith('en')) ?? tracks[0];
  const vtt = await (await f(pick.url, { headers: UA })).text();
  const segments = parseCaptions(vtt);
  if (!segments.length) throw new TranscriptError('no_captions', 'The Vimeo caption track was empty.');
  return { text: segmentsToText(segments), segments, source: 'Vimeo captions', language: pick.lang, duration_sec: segments.at(-1)?.end };
}

// ---- AssemblyAI (async) ----
export async function assemblySubmit(audioUrl: string, key: string, f: typeof fetch): Promise<string> {
  const r = await f('https://api.assemblyai.com/v2/transcript', { method: 'POST', headers: { authorization: key, 'content-type': 'application/json' }, body: JSON.stringify({ audio_url: audioUrl, speaker_labels: true, language_detection: true }) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new TranscriptError('provider_error', j.error ? `Transcription could not start: ${j.error}` : 'Transcription could not start.');
  return j.id;
}

export async function assemblyPoll(id: string, key: string, f: typeof fetch): Promise<{ status: 'processing' } | { status: 'completed'; result: TranscriptResult } > {
  const r = await f(`https://api.assemblyai.com/v2/transcript/${id}`, { headers: { authorization: key } });
  const j: any = await r.json();
  if (j.status === 'error') throw new TranscriptError('provider_error', `Transcription failed: ${j.error ?? 'the file could not be processed'}. Check that the link is a direct, publicly downloadable audio/video file.`);
  if (j.status !== 'completed') return { status: 'processing' };
  let segments: Segment[] = [];
  const s = await f(`https://api.assemblyai.com/v2/transcript/${id}/sentences`, { headers: { authorization: key } });
  if (s.ok) segments = (((await s.json()) as any).sentences ?? []).map((x: any) => ({ start: x.start / 1000, end: x.end / 1000, text: x.text }));
  return { status: 'completed', result: { text: segments.length ? segmentsToText(segments) : j.text, segments, source: 'AssemblyAI transcription', language: j.language_code, duration_sec: j.audio_duration } };
}

export const ZOOM_HELP = 'Zoom recording links are protected by the host\'s sign-in or passcode, so we can\'t open them directly. In Zoom, open Recordings → your meeting and either (1) download the audio-only (M4A) or video (MP4) file and upload it here, or (2) download the Audio Transcript (.vtt) and upload that — it\'s instant.';

export interface Secrets { ASSEMBLYAI_API_KEY?: string; SUPADATA_API_KEY?: string; VIMEO_ACCESS_TOKEN?: string }
export type Resolution = { kind: 'done'; result: TranscriptResult } | { kind: 'job'; provider: 'assemblyai'; jobId: string };

/** Orchestrates the provider chain for a recording URL. */
export async function resolveTranscript(rawUrl: string, f: typeof fetch, s: Secrets): Promise<Resolution> {
  const d = detectPlatform(rawUrl);
  const attempts: string[] = [];
  if (d.platform === 'youtube') {
    if (!d.id) throw new TranscriptError('unsupported_url', 'That YouTube link is missing the video id. Copy the link from the Share button and try again.');
    try { return { kind: 'done', result: await youtubeCaptions(d.id, f) }; }
    catch (e) { attempts.push((e as Error).message); if (e instanceof TranscriptError && e.code === 'private_or_blocked' && !s.SUPADATA_API_KEY) throw e; }
    if (s.SUPADATA_API_KEY) {
      try { return { kind: 'done', result: await supadataTranscript(d.url, s.SUPADATA_API_KEY, f) }; } catch (e) { attempts.push((e as Error).message); }
    }
    throw new TranscriptError('no_captions', `${attempts[0] ?? 'We could not get captions for this video.'} You can upload the video/audio file or paste the transcript instead.`);
  }
  if (d.platform === 'vimeo') {
    if (!d.id) throw new TranscriptError('unsupported_url', 'That Vimeo link is missing the video number.');
    return { kind: 'done', result: await vimeoCaptions(d.id, d.hash, f, s.VIMEO_ACCESS_TOKEN) };
  }
  if (d.platform === 'zoom') {
    if (/\/rec\/download\//.test(d.url) && s.ASSEMBLYAI_API_KEY) return { kind: 'job', provider: 'assemblyai', jobId: await assemblySubmit(d.url, s.ASSEMBLYAI_API_KEY, f) };
    throw new TranscriptError('needs_upload', ZOOM_HELP);
  }
  if (d.platform === 'direct_media') {
    if (!s.ASSEMBLYAI_API_KEY) throw new TranscriptError('provider_not_configured', 'Audio/video transcription is not switched on yet for this app. Please paste or upload a transcript instead.');
    return { kind: 'job', provider: 'assemblyai', jobId: await assemblySubmit(d.url, s.ASSEMBLYAI_API_KEY, f) };
  }
  throw new TranscriptError('unsupported_url', 'Paste a YouTube, Vimeo or Zoom link — or upload the recording or its transcript.');
}
