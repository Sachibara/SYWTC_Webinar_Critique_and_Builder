import { describe, it, expect, vi } from 'vitest';
import { detectPlatform, parseCaptions, parseJson3, segmentsToText, fromPastedText, youtubeCaptions, vimeoCaptions, resolveTranscript, assemblyPoll, TranscriptError, fmtTime } from '../base44/shared/transcript.ts';

const res = (body: any, ok = true, status = 200) => ({ ok, status, json: async () => body, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });

describe('platform detection', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10', 'youtube', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ', 'youtube', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/live/abcDEF12345', 'youtube', 'abcDEF12345'],
    ['https://vimeo.com/123456789', 'vimeo', '123456789'],
    ['https://vimeo.com/123456789/ab12cd34ef', 'vimeo', '123456789'],
    ['https://player.vimeo.com/video/987654?h=ff00aa', 'vimeo', '987654'],
    ['https://us02web.zoom.us/rec/share/xyz', 'zoom', undefined],
    ['https://cdn.example.com/webinar.mp4', 'direct_media', undefined],
    ['not a url', 'unknown', undefined],
  ])('%s → %s', (u, p, id) => { const d = detectPlatform(u); expect(d.platform).toBe(p); expect(d.id).toBe(id); });
  it('keeps the Vimeo privacy hash', () => { expect(detectPlatform('https://vimeo.com/123/abc123').hash).toBe('abc123'); });
});

describe('caption parsing', () => {
  const vtt = 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:04.000\nWelcome everybody\n\n2\n00:00:05.000 --> 00:00:07.500\n<v Ashley>drop where you are joining from\n\n3\n00:01:02.000 --> 00:01:04.000\nlet us dive in';
  it('parses VTT with timestamps', () => {
    const s = parseCaptions(vtt);
    expect(s).toHaveLength(3); expect(s[1]).toMatchObject({ start: 5, text: 'drop where you are joining from' });
  });
  it('parses SRT', () => { expect(parseCaptions('1\n00:00:01,500 --> 00:00:02,000\nHi there')[0]).toMatchObject({ start: 1.5, text: 'Hi there' }); });
  it('groups into timestamped paragraphs', () => { expect(segmentsToText(parseCaptions(vtt))).toBe('[0:01] Welcome everybody drop where you are joining from\n[1:02] let us dive in'); });
  it('formats hours', () => { expect(fmtTime(3725)).toBe('1:02:05'); });
  it('parses YouTube json3', () => { expect(parseJson3({ events: [{ tStartMs: 1000, dDurationMs: 500, segs: [{ utf8: 'hi ' }, { utf8: 'there' }] }, { tStartMs: 2000 }] })).toEqual([{ start: 1, end: 1.5, text: 'hi there' }]); });
  it('accepts pasted transcripts and rejects tiny ones', () => {
    expect(() => fromPastedText('too short')).toThrow(TranscriptError);
    expect(fromPastedText('word '.repeat(100)).source).toBe('Pasted transcript');
    expect(fromPastedText(vtt + '\n\n' + '4\n00:02:00.000 --> 00:02:05.000\n' + 'more words '.repeat(40)).source).toBe('Uploaded caption file');
  });
});

describe('providers (mocked network)', () => {
  const player = { playabilityStatus: { status: 'OK' }, videoDetails: { lengthSeconds: '5400' }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ baseUrl: 'https://yt/cap?x=1', languageCode: 'en', kind: 'asr' }] } } };
  const html = `<script>var ytInitialPlayerResponse = ${JSON.stringify(player)};var meta = 1;</script>`;
  it('YouTube: reads the caption track from the watch page', async () => {
    const f = vi.fn().mockResolvedValueOnce(res(html)).mockResolvedValueOnce(res({ events: [{ tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: 'Hello cashletes' }] }] }));
    const r = await youtubeCaptions('abc', f as any);
    expect(f.mock.calls[1][0]).toBe('https://yt/cap?x=1&fmt=json3');
    expect(r).toMatchObject({ text: '[0:00] Hello cashletes', duration_sec: 5400, language: 'en' });
    expect(r.source).toMatch(/auto-generated/);
  });
  it('YouTube: private videos produce a clear error', async () => {
    const priv = `var ytInitialPlayerResponse = ${JSON.stringify({ playabilityStatus: { status: 'LOGIN_REQUIRED' } })};var x`;
    await expect(youtubeCaptions('abc', vi.fn().mockResolvedValue(res(priv)) as any)).rejects.toMatchObject({ code: 'private_or_blocked' });
  });
  it('Vimeo: reads public text tracks', async () => {
    const f = vi.fn().mockResolvedValueOnce(res({ request: { text_tracks: [{ url: '/texttrack/1.vtt', lang: 'en' }] } })).mockResolvedValueOnce(res('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHi from Vimeo'));
    const r = await vimeoCaptions('123', 'hash9', f as any);
    expect(f.mock.calls[0][0]).toBe('https://player.vimeo.com/video/123/config?h=hash9');
    expect(f.mock.calls[1][0]).toBe('https://player.vimeo.com/texttrack/1.vtt');
    expect(r.text).toBe('[0:00] Hi from Vimeo');
  });
  it('Zoom share links ask for an upload instead of failing silently', async () => {
    await expect(resolveTranscript('https://zoom.us/rec/share/abc', vi.fn() as any, {})).rejects.toMatchObject({ code: 'needs_upload' });
  });
  it('direct media without a transcription key explains the limitation', async () => {
    await expect(resolveTranscript('https://x.com/a.mp4', vi.fn() as any, {})).rejects.toMatchObject({ code: 'provider_not_configured' });
  });
  it('direct media with AssemblyAI starts an async job', async () => {
    const f = vi.fn().mockResolvedValue(res({ id: 'job1', status: 'queued' }));
    expect(await resolveTranscript('https://x.com/a.mp4', f as any, { ASSEMBLYAI_API_KEY: 'k' })).toEqual({ kind: 'job', provider: 'assemblyai', jobId: 'job1' });
    expect(JSON.parse(f.mock.calls[0][1].body).audio_url).toBe('https://x.com/a.mp4');
  });
  it('AssemblyAI poll returns sentences with timestamps when complete', async () => {
    const f = vi.fn().mockResolvedValueOnce(res({ status: 'completed', text: 'x', audio_duration: 60, language_code: 'en' })).mockResolvedValueOnce(res({ sentences: [{ text: 'Hello.', start: 0, end: 900 }, { text: 'Bye.', start: 45000, end: 46000 }] }));
    const r: any = await assemblyPoll('job1', 'k', f as any);
    expect(r.status).toBe('completed'); expect(r.result.text).toBe('[0:00] Hello.\n[0:45] Bye.');
  });
  it('YouTube falls back to Supadata when captions are missing and a key is set', async () => {
    const noCaps = `var ytInitialPlayerResponse = ${JSON.stringify({ playabilityStatus: { status: 'OK' } })};var x`;
    const f = vi.fn().mockResolvedValueOnce(res(noCaps)).mockResolvedValueOnce(res({ lang: 'en', content: [{ text: 'From supadata', offset: 0, duration: 1000 }] }));
    const r: any = await resolveTranscript('https://youtu.be/abcdefghijk', f as any, { SUPADATA_API_KEY: 's' });
    expect(r.result.source).toBe('Supadata transcript API');
  });
});
