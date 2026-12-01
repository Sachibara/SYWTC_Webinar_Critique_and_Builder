import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Browser speech-to-text (Web Speech API). Supported in Chrome, Edge and Safari.
 * Returns supported=false elsewhere so the UI hides the mic instead of showing a dead control.
 */
export default function useSpeech({ onFinal, lang = 'en-US' } = {}) {
  const Rec = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const recRef = useRef(null);
  const onFinalRef = useRef(onFinal);
  useEffect(() => { onFinalRef.current = onFinal; }, [onFinal]);

  const stop = useCallback(() => { recRef.current?.stop(); }, []);
  const start = useCallback(() => {
    if (!Rec) return;
    setError(null);
    const rec = new Rec();
    rec.lang = lang; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (ev) => {
      let fin = '', mid = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) fin += t; else mid += t;
      }
      setInterim(mid);
      if (fin) onFinalRef.current?.(fin.trim());
    };
    rec.onerror = (ev) => setError(ev.error === 'not-allowed' ? 'Microphone permission was blocked. Allow it in your browser settings to talk to your coach.' : 'Voice input stopped. You can keep typing or tap the mic again.');
    rec.onend = () => { setListening(false); setInterim(''); };
    recRef.current = rec;
    rec.start();
    setListening(true);
  }, [Rec, lang]);

  useEffect(() => () => recRef.current?.abort?.(), []);
  return { supported: !!Rec, listening, interim, error, start, stop };
}
