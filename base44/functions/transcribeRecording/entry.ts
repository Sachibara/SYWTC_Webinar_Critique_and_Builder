/**
 * transcribeRecording — turns a recording into a timestamped transcript.
 *   { action: 'start', project_id, url }             YouTube / Vimeo / Zoom / direct media link
 *   { action: 'start', project_id, file_uri }        privately uploaded audio/video (needs ASSEMBLYAI_API_KEY)
 *   { action: 'start', project_id, transcript_text } pasted text or an uploaded .txt/.vtt/.srt
 *   { action: 'poll',  project_id }                  check an async transcription job
 * Output: { status: 'ready'|'processing'|'failed', project, error? }
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { json, errorResponse, readBody, requireUser, getSecret, HttpError } from '../../shared/http.ts';
import { resolveTranscript, fromPastedText, assemblySubmit, assemblyPoll, detectPlatform, TranscriptError, type TranscriptResult } from '../../shared/transcript.ts';

const secrets = () => ({ ASSEMBLYAI_API_KEY: getSecret('ASSEMBLYAI_API_KEY'), SUPADATA_API_KEY: getSecret('SUPADATA_API_KEY'), VIMEO_ACCESS_TOKEN: getSecret('VIMEO_ACCESS_TOKEN') });

async function saveTranscript(base44: any, project: any, r: TranscriptResult) {
  const T = base44.entities.WebinarTranscript;
  const existing = await T.filter({ project_id: project.id });
  const data = { project_id: project.id, text: r.text, source: r.source, language: r.language, duration_sec: r.duration_sec };
  if (existing[0]) await T.update(existing[0].id, data); else await T.create(data);
  return base44.entities.WebinarProject.update(project.id, {
    transcript_status: 'ready', transcript_error: '', transcription_job: null,
    transcript_meta: { source: r.source, language: r.language, duration_sec: r.duration_sec, chars: r.text.length },
    critique_status: 'none', critique_notes: [], critique: null, critique_progress: null,
  });
}

export default async function handler(req: Request): Promise<Response> {
  let base44: any, project: any;
  try {
    base44 = createClientFromRequest(req);
    await requireUser(base44);
    const body = await readBody(req);
    project = await base44.entities.WebinarProject.get(body.project_id).catch(() => null);
    if (!project) throw new HttpError(404, 'We could not find that webinar project.', 'not_found');
    const s = secrets();

    if (body.action === 'poll') {
      const job = project.transcription_job;
      if (!job?.id) return json({ status: project.transcript_status, project });
      if (!s.ASSEMBLYAI_API_KEY) throw new TranscriptError('provider_not_configured', 'Transcription is not configured.');
      const r = await assemblyPoll(job.id, s.ASSEMBLYAI_API_KEY, fetch);
      if (r.status === 'processing') return json({ status: 'processing', project });
      return json({ status: 'ready', project: await saveTranscript(base44, project, r.result) });
    }

    if (body.action !== 'start') throw new HttpError(400, 'Unknown action.', 'bad_request');

    if (typeof body.transcript_text === 'string') {
      return json({ status: 'ready', project: await saveTranscript(base44, project, fromPastedText(body.transcript_text)) });
    }

    if (body.file_uri) {
      if (!s.ASSEMBLYAI_API_KEY) throw new TranscriptError('provider_not_configured', 'Audio/video transcription is not switched on yet. Please paste or upload a transcript (.txt, .vtt or .srt) instead.');
      const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({ file_uri: body.file_uri, expires_in: 3600 });
      const id = await assemblySubmit(signed_url, s.ASSEMBLYAI_API_KEY, fetch);
      const updated = await base44.entities.WebinarProject.update(project.id, { transcript_status: 'processing', transcript_error: '', transcription_job: { provider: 'assemblyai', id, started_at: new Date().toISOString() }, source: { ...(project.source ?? {}), platform: 'upload' } });
      return json({ status: 'processing', project: updated });
    }

    const url = String(body.url ?? '').trim();
    if (!url) throw new HttpError(400, 'Paste a recording link, upload a file, or paste a transcript.', 'bad_request');
    const d = detectPlatform(url);
    await base44.entities.WebinarProject.update(project.id, { transcript_status: 'fetching', transcript_error: '', source: { url, platform: d.platform, video_id: d.id } });
    const res = await resolveTranscript(url, fetch, s);
    if (res.kind === 'job') {
      const updated = await base44.entities.WebinarProject.update(project.id, { transcript_status: 'processing', transcription_job: { provider: res.provider, id: res.jobId, started_at: new Date().toISOString() } });
      return json({ status: 'processing', project: updated });
    }
    return json({ status: 'ready', project: await saveTranscript(base44, project, res.result) });
  } catch (e) {
    if (e instanceof TranscriptError && base44 && project) {
      const updated = await base44.entities.WebinarProject.update(project.id, { transcript_status: 'failed', transcript_error: e.message, transcription_job: null }).catch(() => project);
      return json({ status: 'failed', error: e.message, code: e.code, project: updated }, 200);
    }
    return errorResponse(e, 'We could not process that recording right now. Please try again, or paste the transcript instead.');
  }
}
