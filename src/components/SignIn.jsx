import { base44 } from '@/api/base44Client';
import { APP, LOGO_URL } from '@/lib/brand';

/** Branded sign-in gate. Uses Google sign-in, the method enabled for the SYWTC workspace apps. */
export default function SignIn({ notInvited = false }) {
  return (
    <div className="min-h-screen grid place-items-center p-4 signin-bg">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl text-center">
        <div className="inline-block rounded-brand bg-gold px-5 py-4"><img src={LOGO_URL} width="621" height="255" alt="Speak Your Way To Cash" className="block h-auto w-44" /></div>
        <p className="subhead mt-6 text-ink-500">{APP.name}</p>
        {notInvited ? (
          <>
            <h1 className="text-4xl mt-2">Almost there</h1>
            <p className="mt-3 text-sm text-ink-600">Your account hasn&apos;t been given access to this coach yet. Ask the Speak Your Way To Cash® team to invite this email, then sign in again.</p>
            <button className="btn-ghost mt-6 w-full" onClick={() => base44.auth.logout(window.location.origin)}>Use a different account</button>
          </>
        ) : (
          <>
            <h1 className="text-4xl mt-2">Sign in</h1>
            <p className="mt-3 text-sm text-ink-600">{APP.tagline}</p>
            <button className="btn-gold mt-6 w-full py-3 text-base" onClick={() => base44.auth.loginWithProvider('google', window.location.href)}>Continue with Google</button>
            <p className="mt-3 text-xs text-ink-400">Use the email your invitation was sent to. By continuing you agree to the <a href="/terms" className="underline">terms &amp; privacy notice</a>.</p>
          </>
        )}
      </div>
    </div>
  );
}
