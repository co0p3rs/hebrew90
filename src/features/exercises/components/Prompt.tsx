import { SpeakButton } from '@/components/SpeakButton';
import { He, Mixed, cn } from '@/components/ui';
import { useSettings } from '@/hooks/useSettings';
import type { Lang } from '../engine/types';
import { ListenControls } from './ListenControls';

/** Renders a question prompt in the right direction, with optional audio and transcription. */
export function Prompt({
  text,
  lang,
  sub,
  audio,
  hidden,
  revealed,
  subIsTranscription = true,
  cursive,
}: {
  text: string;
  lang: Lang;
  sub?: string;
  audio?: string;
  hidden?: boolean;
  revealed?: boolean;
  subIsTranscription?: boolean;
  cursive?: boolean;
}) {
  const settings = useSettings();
  if (hidden) {
    return (
      <div className="flex flex-col items-center gap-2">
        <ListenControls text={audio ?? text} />
        {revealed && (
          <div className="animate-pop-in text-center">
            <He className="text-3xl font-semibold">{text}</He>
            {sub && settings.showTranscription && <div className="muted mt-1">{sub}</div>}
          </div>
        )}
      </div>
    );
  }
  const showSub = sub && (!subIsTranscription || settings.showTranscription || revealed);
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="flex items-center gap-3">
        {lang === 'he' ? (
          <He
            className={cn(
              'font-semibold leading-snug',
              cursive
                ? 'font-cursive text-7xl font-normal'
                : text.length > 24
                  ? 'text-3xl'
                  : 'text-4xl sm:text-5xl',
            )}
          >
            {text.split('___').map((part, i, arr) => (
              <span key={i}>
                {part}
                {i < arr.length - 1 && (
                  <span className="mx-1 inline-block min-w-16 border-b-4 border-dashed border-brand-400 align-baseline">
                    &nbsp;
                  </span>
                )}
              </span>
            ))}
          </He>
        ) : (
          <p className="text-2xl font-semibold leading-snug sm:text-3xl">
            <Mixed text={text} />
          </p>
        )}
        {audio && lang === 'he' && <SpeakButton text={audio} />}
      </div>
      {showSub && <div className="muted text-base">{sub}</div>}
    </div>
  );
}
