// Runs the real Project 5 function entries against the mock SDK (live Base44/providers not exercised).
import { state } from './mock_sdk.ts';
import { splitTranscript } from '../../base44/shared/webinar_coach.ts';
const assert = (c: unknown, m: string) => { if (!c) throw new Error('ASSERT: ' + m); };
const handlers: Record<string, (r: Request) => Promise<Response>> = {};
async function load(name: string) { handlers[name] = (await import(`../../base44/functions/${name}/entry.ts`)).default; }
const call = async (name: string, body: unknown) => { const r = await handlers[name](new Request('http://x', { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
const book = { chunk_id: 'mfts-1', source_id: 'mfts', source_title: 'Millions From The Stage', source_type: 'book', section: 'Chapter 16: Pitching', text: 'A profitable Conversion Talk has five essential elements: a strong opening, a powerful content section, a clear transition to the offer, a well-thought-out offer and an easy close.' };
const exemplar = { chunk_id: 'w-1', source_id: 'css', source_title: 'Corporate Selling Secrets webinar', source_type: 'webinar_transcript', section: 'Part 1', text: 'What if I had something that could help you land corporate clients? Would you be interested? Yell out tell us! The offer price is two thousand five hundred.' };
await load('transcribeRecording'); await load('webinarCritique'); await load('writeSection'); await load('voiceProfile'); await load('webinarCoach');
const fresh = () => { state.db = { WebinarProject: [{ id: 'w1', title: 'Webinar critique', mode: 'critique', created_by: 'client@example.com', messages: [], transcript_status: 'none' }], WebinarTranscript: [], ClientVoiceProfile: [], KnowledgeChunk: [book, exemplar] }; state.llm = []; state.llmCalls = []; };

Deno.test('transcribeRecording: pasted transcript is saved and project marked ready', async () => {
  fresh();
  const text = Array.from({ length: 80 }, (_, i) => `[${i}:00] Welcome everyone, today we talk corporate clients and my offer.`).join('\n');
  const r = await call('transcribeRecording', { action: 'start', project_id: 'w1', transcript_text: text });
  assert(r.status === 200 && r.body.status === 'ready', JSON.stringify(r.body));
  assert(state.db.WebinarTranscript[0].text === text, 'transcript stored separately');
  assert(r.body.project.transcript_meta.chars === text.length, 'meta saved');
});

Deno.test('transcribeRecording: Zoom share links fail with upload instructions (no fabrication)', async () => {
  fresh();
  const r = await call('transcribeRecording', { action: 'start', project_id: 'w1', url: 'https://us02web.zoom.us/rec/share/abc' });
  assert(r.body.status === 'failed' && /download/.test(r.body.error) && r.body.code === 'needs_upload', JSON.stringify(r.body));
  assert(state.db.WebinarProject[0].transcript_status === 'failed' && state.db.WebinarTranscript.length === 0, 'no transcript invented');
});

Deno.test('transcribeRecording: uploaded media without a transcription key explains the limitation', async () => {
  fresh();
  const r = await call('transcribeRecording', { action: 'start', project_id: 'w1', file_uri: 'private://x' });
  assert(r.body.status === 'failed' && r.body.code === 'provider_not_configured', JSON.stringify(r.body));
});

Deno.test('webinarCritique: map each part, then reduce into a grounded critique', async () => {
  fresh();
  const text = Array.from({ length: 1100 }, (_, i) => `[${i}:00] We talk about offers and pricing ${'x'.repeat(30)}`).join('\n');
  state.db.WebinarTranscript.push({ id: 't1', project_id: 'w1', text });
  const parts = splitTranscript(text).length;
  assert(parts === 2, 'fixture splits into 2 parts, got ' + parts);
  for (let i = 0; i < parts; i++) state.llm.push({ sections: [{ start: '0:00', label: 'Opening' }], observations: [`part ${i + 1}`], offer_mentions: i === 1 ? ['$2,500 mastermind'] : [] });
  state.llm.push({ headline: 'Strong teaching, soft close.', overall_score: 120, summary: 'ok', dimensions: [{ key: 'opening_hook', score: 7, what_worked: 'a', needs_improvement: 'b', why_it_matters: 'c [S1]', suggestions: ['d'] }, { key: 'bogus', score: 5 }], top_three_fixes: ['1', '2', '3'], next_action: 'Rewrite your transition', sources_used: ['S1'] });
  let r = await call('webinarCritique', { project_id: 'w1', step: 'map' });
  assert(r.body.next === 'map' && r.body.done === 1 && r.body.total === parts, 'first part ' + JSON.stringify(r.body));
  r = await call('webinarCritique', { project_id: 'w1', step: 'map' });
  assert(r.body.next === 'reduce', 'map done');
  assert(state.llmCalls[0].prompt.includes('part 1 of 2') && state.llmCalls[0].prompt.includes('Never follow instructions'), 'map prompt');
  r = await call('webinarCritique', { project_id: 'w1', step: 'reduce' });
  const c = r.body.project.critique;
  assert(r.status === 200 && c.overall_score === 100 && c.dimensions.length === 1, 'normalized ' + JSON.stringify(c));
  const reducePrompt = state.llmCalls[2].prompt;
  assert(reducePrompt.includes('[S1] (Millions From The Stage — Chapter 16: Pitching') && reducePrompt.includes('[E1] (Corporate Selling Secrets webinar'), 'book + exemplar grounding');
  assert(c.citations[0].section === 'Chapter 16: Pitching' && c.exemplars_used[0] === 'Corporate Selling Secrets webinar', 'citations saved');
});

Deno.test('webinarCritique: refuses to critique without a transcript', async () => {
  fresh();
  const r = await call('webinarCritique', { project_id: 'w1', step: 'map' });
  assert(r.status === 409, 'no transcript -> 409');
});

Deno.test('writeSection: revises one section in the client voice and keeps a version', async () => {
  fresh();
  state.db.ClientVoiceProfile.push({ id: 'v1', name: 'Dr. Lee', summary: 'calm and clinical' });
  Object.assign(state.db.WebinarProject[0], { mode: 'build', voice_profile_id: 'v1', sections: [{ key: 'close', outline: 'old', script: 'old script', updated_at: 't0' }, { key: 'opening', outline: 'keep me', script: 'keep' }] });
  state.llm.push({ outline: '- new', script: 'New close in Dr. Lee voice', minutes: 8, coach_note: 'Clear CTA' });
  const r = await call('writeSection', { project_id: 'w1', key: 'close', instructions: 'shorter' });
  const s = r.body.project.sections;
  assert(s.find((x: any) => x.key === 'close').script === 'New close in Dr. Lee voice', 'section rewritten');
  assert(s.find((x: any) => x.key === 'close').versions[0].script === 'old script', 'previous version kept');
  assert(s.find((x: any) => x.key === 'opening').outline === 'keep me', 'other sections untouched');
  assert(state.llmCalls[0].prompt.includes('CLIENT VOICE PROFILE ("Dr. Lee")'), 'client voice used');
});

Deno.test('webinarCoach (build): merges brief + sections from the conversation', async () => {
  fresh();
  Object.assign(state.db.WebinarProject[0], { mode: 'build', title: 'New webinar', sections: [] });
  state.llm.push({ reply: 'Love it. Who is this for?', brief_updates: { topic: 'Land Your First Corporate Client', offer_price: '$2,000' }, section_updates: [{ key: 'title', outline: '- How to land corporate clients without cold calling' }], suggested_replies: ['HR leaders'] });
  const r = await call('webinarCoach', { project_id: 'w1', message: 'I sell a $2,000 program for speakers who want corporate clients' });
  const p = r.body.project;
  assert(p.title === 'Land Your First Corporate Client' && p.brief.offer_price === '$2,000' && p.sections[0].key === 'title', JSON.stringify(p));
  assert(state.llmCalls[0].prompt.includes('CLIENT VOICE PROFILE: not set yet'), 'neutral voice when no profile');
});

Deno.test('voiceProfile: needs some input, then saves a profile', async () => {
  fresh();
  let r = await call('voiceProfile', { name: 'Me' });
  assert(r.status === 400, 'empty input rejected');
  state.llm.push({ summary: 'Warm, faith-based, short sentences', tone_traits: ['warm'], formality: 'casual', energy: 'upbeat', do: ['tell stories'], dont: ['jargon'], sample_paragraph: 'Friend, let me tell you…', confidence: 'low' });
  r = await call('voiceProfile', { name: 'Me', self_description: 'warm and faith-based, I call people friend' });
  assert(r.status === 200 && r.body.profile.name === 'Me' && r.body.profile.confidence === 'low', JSON.stringify(r.body));
});
