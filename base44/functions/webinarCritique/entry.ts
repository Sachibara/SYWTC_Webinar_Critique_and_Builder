/**
 * webinarCritique — map/reduce critique of a long transcript with visible progress.
 * The client calls { project_id, step: 'map' } repeatedly (one transcript part per call, so long
 * recordings never hit function time limits), then { project_id, step: 'reduce' } for the report.
 * Output: { project, done, total, next: 'map'|'reduce'|null }
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { json, errorResponse, readBody, requireUser, invokeJson, HttpError } from '../../shared/http.ts';
import { loadIndex } from '../../shared/kb.ts';
import { search, formatEvidence, citationsFrom } from '../../shared/retrieval.ts';
import { coachVoiceExamples } from '../../shared/voice.ts';
import { splitTranscript, buildMapPrompt, MAP_SCHEMA, buildCritiquePrompt, CRITIQUE_SCHEMA, exemplarBlock, normalizeCritique } from '../../shared/webinar_coach.ts';

const PITCH_TYPES = ['webinar_transcript', 'summit_transcript', 'challenge_transcript'];

export default async function handler(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    await requireUser(base44);
    const { project_id, step } = await readBody(req);
    const project = await base44.entities.WebinarProject.get(project_id).catch(() => null);
    if (!project) throw new HttpError(404, 'We could not find that webinar project.', 'not_found');
    const tr = (await base44.entities.WebinarTranscript.filter({ project_id }))[0];
    if (!tr?.text) throw new HttpError(409, 'There is no transcript yet. Add a recording link or paste a transcript first.', 'no_transcript');

    const parts = splitTranscript(tr.text);
    const notes = project.critique_notes ?? [];

    if (step === 'map') {
      const i = notes.length;
      if (i >= parts.length) return json({ project, done: parts.length, total: parts.length, next: 'reduce' });
      const out = await invokeJson(base44, { prompt: buildMapPrompt(parts[i], i, parts.length), response_json_schema: MAP_SCHEMA });
      const updated = await base44.entities.WebinarProject.update(project_id, {
        critique_status: 'analyzing', critique_notes: [...notes, { part: i + 1, ...out }], critique_progress: { done: i + 1, total: parts.length + 1 },
      });
      return json({ project: updated, done: i + 1, total: parts.length, next: i + 1 < parts.length ? 'map' : 'reduce' });
    }

    if (step === 'reduce') {
      if (notes.length < parts.length) throw new HttpError(409, 'The transcript analysis is not finished yet.', 'not_ready');
      const index = await loadIndex(base44);
      const q = 'conversion talk opening transition offer price reveal value stack close objections urgency webinar hot seat engagement story theory of the sale';
      const books = search(index, q, 6, { sourceTypes: ['book'], boostSections: /Converting|Pitching|Pre-Pitching|Engaging|Storytelling|Frameworks/i });
      // Exemplar query = the generic pitch vocabulary plus what this presenter actually offered,
      // so company pitch transcripts are found even when the specific offer wording differs.
      const pitchText = notes.flatMap((n: any) => [...(n.offer_mentions ?? []), ...(n.pricing_mentions ?? [])]).join(' ');
      const exemplars = search(index, `${q} ${pitchText}`, 4, { sourceTypes: PITCH_TYPES });
      const voice = search(index, 'feedback coaching pitch offer', 3, { sourceTypes: ['founder_voice'] });
      // Opening + the region with the most offer/price talk gives the model verbatim context.
      const pitchPart = notes.reduce((best: any, n: any) => ((n.offer_mentions?.length ?? 0) + (n.pricing_mentions?.length ?? 0) > ((best?.offer_mentions?.length ?? 0) + (best?.pricing_mentions?.length ?? 0)) ? n : best), notes[0]);
      const sample = parts[0].slice(0, 6000) + '\n…\n' + (parts[(pitchPart?.part ?? 1) - 1] ?? '').slice(0, 12000);
      const prompt = buildCritiquePrompt({
        notes, transcriptSample: sample, evidence: formatEvidence(books), exemplars: exemplarBlock(exemplars), voiceExamples: coachVoiceExamples(voice),
        meta: { title: project.title, ...project.transcript_meta, url: project.source?.url },
      });
      const raw = await invokeJson(base44, { prompt, response_json_schema: CRITIQUE_SCHEMA });
      const critique = { ...normalizeCritique(raw), citations: citationsFrom(books, raw.sources_used ?? []), exemplars_used: exemplars.map((e) => e.source_title), generated_at: new Date().toISOString() };
      const updated = await base44.entities.WebinarProject.update(project_id, { critique, critique_status: 'ready', critique_progress: { done: parts.length + 1, total: parts.length + 1 } });
      return json({ project: updated, done: parts.length, total: parts.length, next: null });
    }

    if (step === 'reset') {
      const updated = await base44.entities.WebinarProject.update(project_id, { critique_notes: [], critique: null, critique_status: 'none', critique_progress: null });
      return json({ project: updated, done: 0, total: parts.length, next: 'map' });
    }
    throw new HttpError(400, 'Unknown step.', 'bad_request');
  } catch (e) {
    return errorResponse(e, 'The critique hit a snag. Tap “Try again” — your progress so far is saved.');
  }
}
