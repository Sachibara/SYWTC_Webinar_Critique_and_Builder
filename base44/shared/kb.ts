/** Loads KnowledgeChunk records (service role) and caches a BM25 index per warm function instance. */
import { buildIndex, type Chunk, type Index } from './retrieval.ts';

let cache: { at: number; index: Index; count: number } | null = null;

export async function loadIndex(base44: any, ttlMs = 10 * 60 * 1000): Promise<Index> {
  if (cache && Date.now() - cache.at < ttlMs) return cache.index;
  const E = base44.asServiceRole.entities.KnowledgeChunk;
  const fields = ['chunk_id', 'source_id', 'source_title', 'source_type', 'section', 'page_start', 'page_end', 'text'];
  const all: Chunk[] = [];
  const page = 500;
  for (let skip = 0; skip < 20000; skip += page) {
    const rows: Chunk[] = await E.list('chunk_id', page, skip, fields);
    all.push(...rows);
    if (rows.length < page) break;
  }
  cache = { at: Date.now(), index: buildIndex(all), count: all.length };
  return cache.index;
}

export function invalidateIndex() { cache = null; }
