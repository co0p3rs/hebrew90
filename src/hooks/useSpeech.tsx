import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isSpeechSupported, loadVoices, pickHebrewVoice, speakHebrew } from '@/services/speech';
import { useSettings } from './useSettings';

interface SpeechState {
  /** True once voices have been checked. */
  ready: boolean;
  supported: boolean;
  /** A real Hebrew voice is installed. */
  available: boolean;
  voiceName: string | null;
  speaking: boolean;
  speak: (text: string, rate?: number) => Promise<void>;
}

const SpeechContext = createContext<SpeechState | null>(null);

export function SpeechProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [ready, setReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const supported = isSpeechSupported();

  useEffect(() => {
    let alive = true;
    const refresh = () =>
      loadVoices().then((voices) => {
        if (!alive) return;
        setVoice(pickHebrewVoice(voices));
        setReady(true);
      });
    void refresh();
    if (supported) window.speechSynthesis.addEventListener('voiceschanged', refresh);
    return () => {
      alive = false;
      if (supported) window.speechSynthesis.removeEventListener('voiceschanged', refresh);
    };
  }, [supported]);

  const speak = useCallback(
    async (text: string, rate?: number) => {
      if (!voice) return;
      setSpeaking(true);
      await speakHebrew(text, voice, rate ?? settings.speechRate);
      setSpeaking(false);
    },
    [voice, settings.speechRate],
  );

  const value = useMemo<SpeechState>(
    () => ({
      ready,
      supported,
      available: !!voice,
      voiceName: voice ? `${voice.name} (${voice.lang})` : null,
      speaking,
      speak,
    }),
    [ready, supported, voice, speaking, speak],
  );
  return <SpeechContext.Provider value={value}>{children}</SpeechContext.Provider>;
}

export function useSpeech(): SpeechState {
  const ctx = useContext(SpeechContext);
  if (!ctx) throw new Error('useSpeech must be used inside SpeechProvider');
  return ctx;
}
