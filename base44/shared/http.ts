/** Small helpers shared by every backend function (Deno). */
export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public code = 'error') { super(message); }
}

/** Never leak internals to clients: map unknown errors to a friendly message, log the detail. */
export function errorResponse(e: unknown, fallback = 'Something went wrong on our side. Please try again in a moment.'): Response {
  if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
  console.error('[function error]', e);
  return json({ error: fallback, code: 'internal' }, 500);
}

export async function readBody(req: Request): Promise<Record<string, any>> {
  try { return await req.json(); } catch { throw new HttpError(400, 'The request body must be JSON.', 'bad_request'); }
}

export async function requireUser(base44: any): Promise<{ id: string; email: string; role?: string; full_name?: string }> {
  let user: any = null;
  try { user = await base44.auth.me(); } catch { /* fallthrough */ }
  if (!user) throw new HttpError(401, 'Please sign in to continue.', 'unauthenticated');
  return user;
}

export async function requireAdmin(base44: any) {
  const user = await requireUser(base44);
  if (user.role !== 'admin') throw new HttpError(403, 'Only SYWTC administrators can manage the knowledge library.', 'forbidden');
  return user;
}

/** InvokeLLM with one retry and JSON coercion. */
export async function invokeJson(base44: any, params: Record<string, any>, retries = 1): Promise<any> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      const out = await base44.asServiceRole.integrations.Core.InvokeLLM(params);
      if (typeof out === 'string') {
        const m = out.match(/\{[\s\S]*\}/);
        if (m) return JSON.parse(m[0]);
        throw new Error('Model returned non-JSON output');
      }
      return out;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

export function getSecret(name: string): string | undefined {
  // deno-lint-ignore no-explicit-any
  const D = (globalThis as any).Deno;
  return D?.env?.get?.(name) || undefined;
}
