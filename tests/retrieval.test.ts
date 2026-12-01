import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { buildIndex, search, tokenize, chunkText, formatEvidence } from '../base44/shared/retrieval.ts';
import { validatePack, textToChunks, stripCaptions } from '../base44/shared/knowledge.ts';

const toy = [
  { chunk_id: 'a', source_id: 'mfts', source_type: 'book', section: 'Chapter 12: Designing', text: 'Price your offer using value-based pricing and the minimum viable price formula with a profit margin.' },
  { chunk_id: 'b', source_id: 'mfts', source_type: 'book', section: 'Chapter 13: Engaging', text: 'Engagement and micro-commitments keep the audience saying yes in the chat.' },
  { chunk_id: 'c', source_id: 'v', source_type: 'founder_voice', section: 'YT', text: 'Pricing is about the transformation, y’all.' },
];

describe('retrieval', () => {
  it('stems and drops stop words', () => { expect(tokenize('Pricing the offers')).toEqual(['pric', 'offer']); });
  it('ranks the relevant chunk first and filters by source type', () => {
    const idx = buildIndex(toy);
    expect(search(idx, 'how do I price my offer', 3, { sourceTypes: ['book'] })[0].chunk_id).toBe('a');
    expect(search(idx, 'pricing', 3, { sourceTypes: ['founder_voice'] }).map((h) => h.chunk_id)).toEqual(['c']);
  });
  it('formats citable evidence', () => { expect(formatEvidence(search(buildIndex(toy), 'price', 1))).toMatch(/^\[S1\] \(.*Chapter 12/); });
  it('chunks long text with overlap', () => {
    const parts = chunkText(Array.from({ length: 1000 }, (_, i) => `w${i}`).join(' '), 380, 60);
    expect(parts.length).toBe(3); expect(parts[1].startsWith('w320')).toBe(true);
  });
  it('strips VTT captions to plain text', () => {
    expect(stripCaptions('WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\nHello <b>there</b>\n\n2\n00:00:03.500 --> 00:00:05.000\nfriends')).toBe('Hello there\nfriends');
  });
  it('validates packs and converts transcripts', () => {
    expect(validatePack({}).ok).toBe(false);
    const v = validatePack({ meta: { format: 'sywtc-knowledge-pack/v1' }, chunks: [{ chunk_id: '1', source_id: 's', source_type: 'book', text: 'x' }] });
    expect(v.ok).toBe(true);
    expect(textToChunks({ title: 'Webinar March', source_type: 'webinar_transcript', text: 'hello '.repeat(500) })[0]).toMatchObject({ source_id: 'webinar-march', chunk_id: 'webinar-march-0000' });
  });
});

// Grounding check against the real (private, git-ignored) book pack when it is available locally.
const PACK = process.env.SYWTC_PACK || '../../private_knowledge_packs/webinar-books.json';
describe.skipIf(!existsSync(PACK))('grounding against the real book pack', () => {
  const pack = JSON.parse(readFileSync(PACK, 'utf8'));
  const idx = buildIndex(pack.chunks);
  const top = (q: string, k = 3) => search(idx, q, k, { sourceTypes: ['book'] }).map((h) => `${h.source_id}:${h.section}`);
  it('pitch questions retrieve MFTS Chapter 16 (Pitching)', () => { expect(top('conversion talk five essential elements strong opening transition close').join()).toMatch(/mfts:Chapter 16/); });
  it('story questions retrieve MFTS Chapter 3 (Storytelling)', () => { expect(top('STORY method starting point transformation opposition faceless enemy').join()).toMatch(/mfts:Chapter 3/); });


  it('webinar questions retrieve MFTS Chapter 7', () => { expect(top('three hour webinar structure hot seat conversion talk').join()).toMatch(/mfts:Chapter 7/); });
});
