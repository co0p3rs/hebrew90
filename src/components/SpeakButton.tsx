import { Volume2, VolumeX } from 'lucide-react';
import { useSpeech } from '@/hooks/useSpeech';
import { tr } from '@/i18n';
import { cn } from './ui';

export function SpeakButton({
  text,
  rate,
  size = 'md',
  className,
  label = tr('Произнести', 'Play'),
}: {
  text: string;
  rate?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}) {
  const { available, ready, speak, speaking } = useSpeech();
  if (!ready) return null;
  const dims = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-14 w-14' }[size];
  const icon = { sm: 16, md: 20, lg: 28 }[size];
  if (!available) {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full text-ink-300 dark:text-ink-600',
          dims,
          className,
        )}
        title={tr('Голос для иврита не найден в этом браузере', 'No Hebrew voice found in this browser')}
        aria-label={tr('Озвучка недоступна: нет голоса для иврита', 'Audio unavailable: no Hebrew voice')}
        role="img"
      >
        <VolumeX size={icon} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void speak(text, rate);
      }}
      aria-label={`${label}: ${text}`}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 transition hover:bg-sky-200 dark:bg-sky-900/50 dark:text-sky-300 dark:hover:bg-sky-900',
        speaking && 'animate-pulse',
        dims,
        className,
      )}
    >
      <Volume2 size={icon} />
    </button>
  );
}
