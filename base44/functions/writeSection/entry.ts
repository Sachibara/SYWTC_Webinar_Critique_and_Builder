/**
 * writeSection — draft or revise ONE builder section without touching the rest.
 * Input: { project_id, key, instructions }   Output: { project, section }
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { json, errorResponse, readBody, requireUser, invokeJson, HttpError } from '../../shared/http.ts';
import { loadIndex } from '../../shared/kb.ts';
import { search, formatEvidence } from '../../shared/retrieval.ts';
import { BUILDER_SECTIONS, buildSectionPrompt, SECTION_SCHEMA } from '../../shared/webinar_coach.ts';

export default async function handler(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    await requireUser(base44);
    const { project_id, key, instructions } = await readBody(req);
    if (!BUILDER_SECTIONS.some((s) => s[0] === key)) throw new HttpError(400, 'Unknown section.', 'bad_request');
    const project = await base44.entities.WebinarProject.get(project_id).catch(() => null);
    if (!project) throw new HttpError(404, 'We could not find that webinar project.', 'not_found');
    const voice = project.voice_profile_id ? await base44.entities.ClientVoiceProfile.get(project.voice_profile_id).catch(() => null) : null;
    const label = BUILDER_SECTIONS.find((s) => s[0] === key)![1];
    const index = await loadIndex(base44);
    const hits = search(index, `${label} ${instructions ?? ''}`, 4, { sourceTypes: ['book'] });
    const out = await invokeJson(base44, { prompt: buildSectionPrompt({ project, key, instructions, voice, evidence: formatEvidence(hits) }), response_json_schema: SECTION_SCHEMA });
    const now = new Date().toISOString();
    const sections = [...(project.sections ?? [])];
    const i = sections.findIndex((s: any) => s.key === key);
    const prev = i >= 0 ? sections[i] : { key };
    const next = { ...prev, ...out, key, updated_at: now, versions: [...(prev.versions ?? []), ...(prev.script ? [{ script: prev.script, outline: prev.outline, at: prev.updated_at }] : [])].slice(-5) };
    if (i >= 0) sections[i] = next; else sections.push(next);
    const updated = await base44.entities.WebinarProject.update(project_id, { sections });
    return json({ project: updated, section: next });
  } catch (e) {
    return errorResponse(e, 'We could not rewrite that section right now. Please try again.');
  }
}
