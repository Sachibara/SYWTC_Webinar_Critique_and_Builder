// Mirrors shared/backend/webinar_coach.ts (a unit test keeps the two lists identical).
export const CRITIQUE_DIMENSIONS = [
  ['opening_hook', 'Opening & hook'],
  ['audience_connection', 'Audience connection & engagement'],
  ['credibility_authority', 'Credibility & authority'],
  ['brand_story', 'Storytelling (STORY Method℠)'],
  ['core_content', 'Core teaching content'],
  ['theory_of_the_sale', 'Theory of the Sale℠ & content-to-offer mapping'],
  ['transition_to_offer', 'Transition to the offer'],
  ['offer_presentation', 'Offer presentation & value stack'],
  ['pricing_presentation', 'Pricing presentation'],
  ['objection_handling', 'Objection handling'],
  ['urgency_ethics', 'Urgency & ethics'],
  ['call_to_action_close', 'Call to action & close'],
  ['after_the_yes', 'After the yes & Q&A'],
];

export const BUILDER_SECTIONS = [
  ['goals', 'Webinar goal & offer'],
  ['audience', 'Target audience & transformation'],
  ['title', 'Title & subtitle'],
  ['theory', 'Theory of the Sale℠'],
  ['opening', 'Opening & hook (first 5 minutes)'],
  ['authority', 'Introduction & authority'],
  ['brand_story', 'Brand story (STORY Method℠)'],
  ['teaching_1', 'Teaching point 1 + hot seat'],
  ['teaching_2', 'Teaching point 2 + hot seat'],
  ['teaching_3', 'Teaching point 3 + hot seat'],
  ['pre_pitch', 'Pre-pitch: identity & price anchors'],
  ['transition', 'Transition to the offer'],
  ['offer', 'Offer presentation & value stack'],
  ['pricing', 'Price reveal & special pricing'],
  ['faq_objections', 'FAQ slides & objection handling'],
  ['close', 'Call to action & close'],
  ['qa', 'Strategic Q&A plan'],
  ['follow_up', 'Re-pitch & follow-up'],
];

export const dimLabel = (k) => CRITIQUE_DIMENSIONS.find((d) => d[0] === k)?.[1] ?? k;

export function critiqueToMarkdown(p) {
  const c = p.critique ?? {};
  return `# Webinar critique — ${p.title}
${p.source?.url ? `Recording: ${p.source.url}\n` : ''}Transcript source: ${p.transcript_meta?.source ?? '—'}

## ${c.headline ?? ''}
**Overall score:** ${c.overall_score ?? '—'}/100

${c.summary ?? ''}

**Theory of the Sale detected:** ${c.theory_of_the_sale_detected ?? '—'}

## Top three fixes
${(c.top_three_fixes ?? []).map((f, i) => `${i + 1}. ${f}`).join('\n')}

${(c.dimensions ?? []).map((d) => `## ${dimLabel(d.key)} — ${d.score}/10
**What worked:** ${d.what_worked}

**Needs improvement:** ${d.needs_improvement}

**Why it matters:** ${d.why_it_matters}
${d.evidence?.length ? `\n**From your recording:**\n${d.evidence.map((e) => `- [${e.timestamp ?? ''}] “${e.quote ?? ''}”`).join('\n')}\n` : ''}
**Do this:**
${(d.suggestions ?? []).map((s) => `- ${s}`).join('\n')}
${d.example_rewrite ? `\n> ${d.example_rewrite.replace(/\n/g, '\n> ')}\n` : ''}`).join('\n')}
${c.rewritten_transition ? `## Rewritten transition\n> ${c.rewritten_transition.replace(/\n/g, '\n> ')}\n` : ''}
${c.rewritten_close ? `## Rewritten close\n> ${c.rewritten_close.replace(/\n/g, '\n> ')}\n` : ''}
## Your next action
${c.next_action ?? ''}

${c.limitations ? `_Limitations: ${c.limitations}_\n` : ''}
---
_AI coaching from the Speak Your Way To Cash® Webinar Coach, grounded in Millions From The Stage® and SYWTC pitch transcripts. Educational guidance only; results are not guaranteed._
`;
}

export function scriptToMarkdown(p) {
  const by = Object.fromEntries((p.sections ?? []).map((s) => [s.key, s]));
  const total = (p.sections ?? []).reduce((n, s) => n + (Number(s.minutes) || 0), 0);
  return `# ${p.brief?.topic || p.title}
${p.brief?.audience ? `**Audience:** ${p.brief.audience}  \n` : ''}${p.brief?.offer_name ? `**Offer:** ${p.brief.offer_name}${p.brief.offer_price ? ` (${p.brief.offer_price})` : ''}  \n` : ''}**Estimated run time:** ${total || '—'} minutes

${BUILDER_SECTIONS.filter(([k]) => by[k]).map(([k, label]) => {
  const s = by[k];
  return `## ${label}${s.minutes ? ` · ~${s.minutes} min` : ''}
${s.outline ? `${s.outline}\n` : ''}
${s.script ? `### Script\n${s.script}\n` : ''}${s.engagement_prompts?.length ? `\n**Engagement prompts:** ${s.engagement_prompts.join(' · ')}\n` : ''}`;
}).join('\n')}
---
_Drafted with the Speak Your Way To Cash® Webinar Builder. Replace every [PLACEHOLDER] with your real results and details before presenting._
`;
}
