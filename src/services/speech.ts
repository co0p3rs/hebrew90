// Web Speech API wrapper. Only real Hebrew (he / iw) voices are ever used —
// there is deliberately no fallback to Russian or English voices.

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function isHebrewVoice(v: Pick<SpeechSynthesisVoice, 'lang'>): boolean {
  const lang = v.lang.toLowerCase().replace('_', '-');
  return lang === 'he' || lang.startsWith('he-') || lang === 'iw' || lang.startsWith('iw-');
}

export function pickHebrewVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const hebrew = voices.filter(isHebrewVoice);
  if (!hebrew.length) return null;
  return (
    hebrew.find((v) => v.lang.toLowerCase().replace('_', '-') === 'he-il' && v.localService) ??
    hebrew.find((v) => v.lang.toLowerCase().replace('_', '-') === 'he-il') ??
    hebrew[0] ??
    null
  );
}

export function loadVoices(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener('voiceschanged', done);
      resolve(synth.getVoices());
    };
    synth.addEventListener('voiceschanged', done);
    setTimeout(done, timeoutMs);
  });
}

export function speakHebrew(text: string, voice: SpeechSynthesisVoice, rate = 0.9): Promise<void> {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = Math.min(2, Math.max(0.3, rate));
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}
