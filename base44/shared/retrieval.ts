/**
 * Lightweight document retrieval (BM25) over KnowledgeChunk records.
 * Pure TypeScript: runs in Base44's Deno functions and in Node unit tests.
 * This is retrieval-augmented generation, not model fine-tuning.
 */
export interface Chunk {
  id?: string;
  chunk_id: string;
  source_id: string;
  source_title?: string;
  source_type?: string;
  section?: string;
  page_start?: number;
  page_end?: number;
  text: string;
}

export interface Hit extends Chunk { score: number }

const STOP = new Set(('a an and are as at be but by for from has have i if in into is it its me my of on or our so ' +
  'that the their them then there these they this to was we were what when which who will with you your yours ' +
  'just can do does did not no yes how about all any been being more most some such than too very also').split(' '));

export function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9$%\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
}

/** Tiny suffix stemmer — enough to match price/pricing/priced, offer/offers, etc. */
export function stem(t: string): string {
  if (t.length <= 4) return t;
  for (const suf of ['ations', 'ation', 'ings', 'ing', 'edly', 'ed', 'ies', 'es', 's', 'ly']) {
    if (t.endsWith(suf) && t.length - suf.length >= 3) {
      const base = t.slice(0, -suf.length);
      return suf === 'ies' ? base + 'y' : base;
    }
  }
  return t;
}

export interface Index {
  docs: { chunk: Chunk; tf: Map<string, number>; len: number }[];
  df: Map<string, number>;
  avgLen: number;
}

export function buildIndex(chunks: Chunk[]): Index {
  const df = new Map<string, number>();
  const docs = chunks.map((chunk) => {
    const toks = tokenize(`${chunk.section ?? ''} ${chunk.text}`);
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    return { chunk, tf, len: toks.length };
  });
  const avgLen = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length);
  return { docs, df, avgLen };
}

export function search(index: Index, query: string, k = 6, opts: { sourceTypes?: string[]; boostSections?: RegExp } = {}): Hit[] {
  const q = [...new Set(tokenize(query))];
  if (!q.length) return [];
  const N = index.docs.length, k1 = 1.4, b = 0.75;
  const hits: Hit[] = [];
  for (const d of index.docs) {
    if (opts.sourceTypes && d.chunk.source_type && !opts.sourceTypes.includes(d.chunk.source_type)) continue;
    let s = 0;
    for (const t of q) {
      const f = d.tf.get(t);
      if (!f) continue;
      const n = index.df.get(t) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / index.avgLen)));
    }
    if (s > 0 && opts.boostSections && d.chunk.section && opts.boostSections.test(d.chunk.section)) s *= 1.35;
    if (s > 0) hits.push({ ...d.chunk, score: s });
  }
  hits.sort((a, b2) => b2.score - a.score);
  // diversity: at most 2 adjacent chunks from the same section
  const out: Hit[] = [];
  const perSection = new Map<string, number>();
  for (const h of hits) {
    const key = `${h.source_id}:${h.section}`;
    const c = perSection.get(key) ?? 0;
    if (c >= 2) continue;
    perSection.set(key, c + 1);
    out.push(h);
    if (out.length >= k) break;
  }
  return out;
}

/** Formats hits as numbered evidence blocks the model can cite as [S1], [S2]... */
export function formatEvidence(hits: Hit[], maxCharsEach = 1600): string {
  return hits
    .map((h, i) => {
      const where = [h.source_title, h.section, h.page_start ? `p.${h.page_start}` : ''].filter(Boolean).join(' — ');
      return `[S${i + 1}] (${where})\n${h.text.slice(0, maxCharsEach)}`;
    })
    .join('\n\n');
}

export function citationsFrom(hits: Hit[], used: string[] = []): { ref: string; source: string; section?: string; page?: number }[] {
  const wanted = new Set(used.map((u) => u.replace(/[^\dS]/g, '')));
  return hits
    .map((h, i) => ({ ref: `S${i + 1}`, source: h.source_title ?? h.source_id, section: h.section, page: h.page_start }))
    .filter((c) => !wanted.size || wanted.has(c.ref));
}

/** Split long text (e.g. an uploaded transcript) into overlapping word chunks. */
export function chunkText(text: string, words = 380, overlap = 60): string[] {
  const w = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < w.length; i += words - overlap) {
    out.push(w.slice(i, i + words).join(' '));
    if (i + words >= w.length) break;
  }
  return out;
}
