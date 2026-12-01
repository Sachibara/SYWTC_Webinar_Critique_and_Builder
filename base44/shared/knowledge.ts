/** Validation + chunking for admin knowledge ingestion (books, transcripts, voice references). */
import { chunkText } from './retrieval.ts';

export const SOURCE_TYPES = ['book', 'webinar_transcript', 'summit_transcript', 'challenge_transcript', 'founder_voice', 'other'] as const;

export interface ChunkRow {
  chunk_id: string; source_id: string; source_title: string; source_type: string;
  section?: string; page_start?: number; page_end?: number; text: string; checksum?: string;
}

export function slug(s: string): string {
  return (s || 'source').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'source';
}

/** Validates a "sywtc-knowledge-pack/v1" file produced by tools/build_packs.py. */
export function validatePack(pack: any): { ok: true; chunks: ChunkRow[]; sources: { source_id: string; title: string; count: number }[] } | { ok: false; error: string } {
  if (!pack || pack?.meta?.format !== 'sywtc-knowledge-pack/v1' || !Array.isArray(pack.chunks)) {
    return { ok: false, error: 'This file is not a SYWTC knowledge pack (expected format sywtc-knowledge-pack/v1).' };
  }
  const chunks: ChunkRow[] = [];
  for (const c of pack.chunks) {
    if (!c?.chunk_id || !c?.source_id || typeof c?.text !== 'string' || !c.text.trim()) continue;
    chunks.push({
      chunk_id: String(c.chunk_id).slice(0, 80), source_id: String(c.source_id).slice(0, 60),
      source_title: String(c.source_title ?? c.source_id).slice(0, 160),
      source_type: SOURCE_TYPES.includes(c.source_type) ? c.source_type : 'other',
      section: c.section ? String(c.section).slice(0, 160) : undefined,
      page_start: Number.isFinite(c.page_start) ? c.page_start : undefined,
      page_end: Number.isFinite(c.page_end) ? c.page_end : undefined,
      text: c.text.slice(0, 6000), checksum: c.checksum,
    });
  }
  if (!chunks.length) return { ok: false, error: 'The pack contains no usable chunks.' };
  const by = new Map<string, { source_id: string; title: string; count: number }>();
  for (const c of chunks) {
    const s = by.get(c.source_id) ?? { source_id: c.source_id, title: c.source_title, count: 0 };
    s.count++; by.set(c.source_id, s);
  }
  return { ok: true, chunks, sources: [...by.values()] };
}

/** Converts pasted/uploaded transcript text (TXT, VTT or SRT) into chunk rows. */
export function textToChunks(opts: { title: string; source_type: string; text: string; source_id?: string }): ChunkRow[] {
  const source_id = opts.source_id || slug(opts.title);
  const plain = stripCaptions(opts.text);
  return chunkText(plain).map((t, i) => ({
    chunk_id: `${source_id}-${String(i).padStart(4, '0')}`, source_id, source_title: opts.title,
    source_type: SOURCE_TYPES.includes(opts.source_type as any) ? opts.source_type : 'other',
    section: `Part ${i + 1}`, text: t,
  }));
}

/** Removes WEBVTT/SRT cue numbers and timestamps, keeping spoken text. */
export function stripCaptions(text: string): string {
  return (text || '')
    .replace(/^﻿/, '')
    .replace(/^WEBVTT.*$/m, '')
    .replace(/^NOTE .*$/gm, '')
    .replace(/^\d+\s*$/gm, '')
    .replace(/^\d{1,2}:\d{2}(:\d{2})?[.,]\d{3}\s*-->\s*.*$/gm, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
