// Test double for npm:@base44/sdk used by the Deno handler tests (in-memory entities + scripted LLM).
export const state: any = { user: { id: 'u1', email: 'client@example.com', role: 'user' }, db: {}, llm: [] as any[], llmCalls: [] as any[] };
function table(name: string) {
  state.db[name] ??= [];
  const rows = state.db[name];
  const match = (r: any, q: any) => Object.entries(q || {}).every(([k, v]) => r[k] === v);
  return {
    get: async (id: string) => { const r = rows.find((x: any) => x.id === id); if (!r) throw new Error('nf'); return structuredClone(r); },
    update: async (id: string, d: any) => { const r = rows.find((x: any) => x.id === id); Object.assign(r, d, { updated_date: new Date().toISOString() }); return structuredClone(r); },
    create: async (d: any) => { const r = { id: crypto.randomUUID(), ...d }; rows.push(r); return r; },
    list: async (_s?: any, limit = 50, skip = 0) => rows.slice(skip, skip + limit),
    filter: async (q: any) => rows.filter((r: any) => match(r, q)),
    count: async () => rows.length,
    deleteMany: async (q: any) => { const keep = rows.filter((r: any) => !match(r, q)); rows.length = 0; rows.push(...keep); return {}; },
    bulkCreate: async (ds: any[]) => { ds.forEach((d) => rows.push({ id: crypto.randomUUID(), ...d })); return ds; },
  };
}
const entities: any = new Proxy({}, { get: (_t, n: string) => table(n) });
export function createClientFromRequest(_req: Request) {
  const integrations = { Core: { InvokeLLM: async (p: any) => { state.llmCalls.push(p); return state.llm.shift(); }, CreateFileSignedUrl: async () => ({ signed_url: 'https://signed.example/file.m4a' }) } };
  return { auth: { me: async () => state.user }, entities, asServiceRole: { entities, integrations }, integrations };
}
