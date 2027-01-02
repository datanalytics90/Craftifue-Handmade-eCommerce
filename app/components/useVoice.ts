'use client';
import { useEffect, useRef, useState } from 'react';

// The browser's own speech recognition. It is missing from some browsers (Firefox, many in-app ones), so the button only shows where it works.
type Recognition = { lang: string; interimResults: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };

const engine = () => (typeof window === 'undefined' ? undefined
  : (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition);

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'Allow the microphone in your browser to speak.', 'service-not-allowed': 'Voice input is blocked in this browser.',
  'no-speech': 'I did not hear anything. Try again.', 'audio-capture': 'No microphone was found.', network: 'Voice input needs a connection.',
};

/** `heard` receives words as they arrive; `done` receives the finished sentence. */
export function useVoice(heard: (text: string) => void, done: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState('');
  const active = useRef<Recognition | null>(null);
  useEffect(() => { setSupported(!!engine()); return () => active.current?.abort(); }, []);

  function toggle() {
    if (active.current) return active.current.stop();
    const Engine = engine();
    if (!Engine) return;
    const r = new Engine();
    r.lang = 'en-IN';
    r.interimResults = true;
    let final = '';
    r.onresult = (e) => {
      const parts = Array.from(e.results);
      const said = parts.map((p) => p[0]?.transcript ?? '').join('').slice(0, 500);
      heard(said);
      if (parts.every((p) => p.isFinal)) final = said;
    };
    r.onerror = (e) => setProblem(PROBLEMS[e.error] ?? '');
    r.onend = () => { active.current = null; setListening(false); if (final) done(final); };
    setProblem('');
    active.current = r;
    setListening(true);
    r.start();
  }
  const cancel = () => { const r = active.current; if (!r) return; r.onend = null; r.abort(); active.current = null; setListening(false); };
  return { supported, listening, problem, toggle, cancel };
}
