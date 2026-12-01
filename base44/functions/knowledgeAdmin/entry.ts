/**
 * knowledgeAdmin — admin-only management of the confidential knowledge base.
 * Actions:
 *   { action: 'stats' }
 *   { action: 'ingest_pack', file_url }                    (JSON pack built by tools/build_packs.py, uploaded privately)
 *   { action: 'ingest_text', title, source_type, text }    (pasted / uploaded transcript: TXT, VTT, SRT)
 *   { action: 'delete_source', source_id }
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { json, errorResponse, readBody, requireAdmin, HttpError } from '../../shared/http.ts';
import { validatePack, textToChunks, type ChunkRow } from '../../shared/knowledge.ts';
import { invalidateIndex } from '../../shared/kb.ts';

async function replaceSource(sr: any, source: { source_id: string; title: string; source_type: string }, rows: ChunkRow[]) {
  await sr.entities.KnowledgeChunk.deleteMany({ source_id: source.source_id });
  for (let i = 0; i < rows.length; i += 100) await sr.entities.KnowledgeChunk.bulkCreate(rows.slice(i, i + 100));
  const existing = await sr.entities.KnowledgeSource.filter({ source_id: source.source_id });
  const data = { ...source, chunk_count: rows.length, status: 'ready' };
  if (existing[0]) await sr.entities.KnowledgeSource.update(existing[0].id, data); else await sr.entities.KnowledgeSource.create(data);
}

export default async function handler(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    await requireAdmin(base44);
    const sr = base44.asServiceRole;
    const body = await readBody(req);

    if (body.action === 'stats') {
      const sources = await sr.entities.KnowledgeSource.list('-updated_date', 200);
      const chunks = await sr.entities.KnowledgeChunk.count({});
      return json({ sources, chunks });
    }

    if (body.action === 'ingest_pack') {
      if (!body.file_uri && !body.file_url) throw new HttpError(400, 'Upload the knowledge pack file first.', 'bad_request');
      const url = body.file_uri
        ? (await sr.integrations.Core.CreateFileSignedUrl({ file_uri: body.file_uri, expires_in: 300 })).signed_url
        : body.file_url;
      const res = await fetch(url);
      if (!res.ok) throw new HttpError(400, 'Could not read the uploaded pack.', 'bad_file');
      const v = validatePack(await res.json());
      if (!v.ok) throw new HttpError(400, v.error, 'bad_pack');
      for (const s of v.sources) {
        const rows = v.chunks.filter((c) => c.source_id === s.source_id);
        await replaceSource(sr, { source_id: s.source_id, title: s.title, source_type: rows[0].source_type }, rows);
      }
      invalidateIndex();
      return json({ ok: true, sources: v.sources });
    }

    if (body.action === 'ingest_text') {
      const title = String(body.title ?? '').trim();
      const text = String(body.text ?? '');
      if (!title || text.trim().length < 200) throw new HttpError(400, 'Give the source a title and at least a few paragraphs of text.', 'bad_request');
      const rows = textToChunks({ title, source_type: body.source_type ?? 'other', text, source_id: body.source_id });
      await replaceSource(sr, { source_id: rows[0].source_id, title, source_type: rows[0].source_type }, rows);
      invalidateIndex();
      return json({ ok: true, source_id: rows[0].source_id, chunks: rows.length });
    }

    if (body.action === 'delete_source') {
      if (!body.source_id) throw new HttpError(400, 'Missing source_id.', 'bad_request');
      await sr.entities.KnowledgeChunk.deleteMany({ source_id: body.source_id });
      await sr.entities.KnowledgeSource.deleteMany({ source_id: body.source_id });
      invalidateIndex();
      return json({ ok: true });
    }

    throw new HttpError(400, 'Unknown action.', 'bad_request');
  } catch (e) {
    return errorResponse(e);
  }
}
