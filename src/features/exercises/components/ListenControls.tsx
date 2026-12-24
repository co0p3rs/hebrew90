import { Snail, Volume2 } from 'lucide-react';
import { useEffect } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { useSpeech } from '@/hooks/useSpeech';
import { tr } from '@/i18n';

/** Big replay button + slow playback, for listening exercises. Plays once automatically. */
export function ListenControls({ text, autoPlay = true }: { text: string; autoPlay?: boolean }) {
  const { speak, speaking } = useSpeech();
  const settings = useSettings();
  useEffect(() => {
    if (!autoPlay) return;
    const t = setTimeout(() => void speak(text), 250);
    return () => clearTimeout(t);
  }, [text, autoPlay, speak]);
  return (
    <div className="flex items-center justify-center gap-3 py-2">
      <button
        type="button"
        onClick={() => void speak(text, settings.speechRate)}
        className={`flex h-20 w-20 items-center justify-center rounded-3xl bg-sky-500 text-white shadow-[0_4px_0_0_theme(colors.sky.700)] transition hover:bg-sky-400 active:translate-y-1 active:shadow-none ${speaking ? 'animate-pulse' : ''}`}
        aria-label={tr('Прослушать ещё раз', 'Play again')}
      >
        <Volume2 size={36} />
      </button>
      <button
        type="button"
        onClick={() => void speak(text, Math.max(0.4, settings.speechRate * 0.6))}
        className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 transition hover:bg-sky-200 dark:bg-sky-900/50 dark:text-sky-300"
        aria-label={tr('Прослушать медленно', 'Play slowly')}
        title={tr('Медленно', 'Slow')}
      >
        <Snail size={26} />
      </button>
    </div>
  );
}
