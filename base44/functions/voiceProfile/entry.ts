/**
 * voiceProfile — learns the CLIENT's speaking/writing voice from their description, pasted samples
 * and/or links to their own videos (captions fetched where available).
 * Input: { profile_id?, name, self_description?, samples_text?, urls?: string[] }
 * Output: { profile, sources: [{ url, ok, words?, error? }] }
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { json, errorResponse, readBody, requireUser, invokeJson, getSecret, HttpError } from '../../shared/http.ts';
import { resolveTranscript } from '../../shared/transcript.ts';
import { buildVoicePrompt, VOICE_SCHEMA } from '../../shared/webinar_coach.ts';

export default async function handler(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    await requireUser(base44);
    const b = await readBody(req);
    const name = String(b.name ?? '').trim() || 'My voice';
    const urls: string[] = (Array.isArray(b.urls) ? b.urls : []).map((u: unknown) => String(u).trim()).filter(Boolean).slice(0, 3);
    const s = { SUPADATA_API_KEY: getSecret('SUPADATA_API_KEY'), VIMEO_ACCESS_TOKEN: getSecret('VIMEO_ACCESS_TOKEN') }; // no async jobs here
    const sources: any[] = [];
    let samples = String(b.samples_text ?? '');
    for (const url of urls) {
      try {
        const r = await resolveTranscript(url, fetch, s);
        if (r.kind !== 'done') throw new Error('This link needs a transcription job — paste a transcript instead.');
        const text = r.result.text.replace(/\[\d+:\d{2}(:\d{2})?\]\s*/g, '');
        samples += `\n\n--- From ${url} ---\n${text.slice(0, 12000)}`;
        sources.push({ url, ok: true, words: text.split(/\s+/).length, source: r.result.source });
      } catch (e) { sources.push({ url, ok: false, error: (e as Error).message }); }
    }
    if (!samples.trim() && !String(b.self_description ?? '').trim()) throw new HttpError(400, 'Tell me how you like to sound, paste something you wrote or said, or add a link to one of your videos.', 'bad_request');
    const existing = b.profile_id ? await base44.entities.ClientVoiceProfile.get(b.profile_id).catch(() => null) : null;
    const out = await invokeJson(base44, { prompt: buildVoicePrompt({ selfDescription: b.self_description, samples, existing }), response_json_schema: VOICE_SCHEMA });
    const data = { ...out, name, self_description: b.self_description ?? existing?.self_description ?? '', samples_meta: [...(existing?.samples_meta ?? []), ...sources.filter((x) => x.ok), ...(b.samples_text ? [{ pasted_words: String(b.samples_text).split(/\s+/).length, at: new Date().toISOString() }] : [])].slice(-20) };
    const profile = existing ? await base44.entities.ClientVoiceProfile.update(existing.id, data) : await base44.entities.ClientVoiceProfile.create(data);
    return json({ profile, sources });
  } catch (e) {
    return errorResponse(e, 'We could not build your voice profile right now. Please try again.');
  }
}
