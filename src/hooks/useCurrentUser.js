import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

/** Resolves the signed-in user. status: 'loading' | 'ok' | 'signed_out' | 'not_registered'. */
export default function useCurrentUser() {
  const [state, setState] = useState({ user: null, status: 'loading' });
  useEffect(() => {
    let live = true;
    base44.auth.me()
      .then((user) => live && setState({ user, status: 'ok' }))
      .catch((e) => {
        if (!live) return;
        const code = e?.status ?? e?.response?.status;
        const reason = e?.data?.extra_data?.reason ?? e?.response?.data?.extra_data?.reason;
        setState({ user: null, status: reason === 'user_not_registered' || (code === 403 && reason !== 'auth_required') ? 'not_registered' : 'signed_out' });
      });
    return () => { live = false; };
  }, []);
  return state;
}
