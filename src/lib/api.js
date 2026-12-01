import { base44 } from '@/api/base44Client';

/** Invokes a backend function and returns its JSON body, with client-friendly errors. */
export async function callFunction(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res && typeof res === 'object' && 'data' in res && 'status' in res ? res.data : res;
  } catch (e) {
    const body = e?.response?.data ?? e?.data;
    const msg = body?.error || (e?.response?.status === 401 ? 'Your session expired — please sign in again.' : null);
    const err = new Error(msg || 'We could not reach the coach. Check your connection and try again.');
    err.code = body?.code || e?.response?.status;
    throw err;
  }
}
