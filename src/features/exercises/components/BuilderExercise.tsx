import { useEffect, useState } from 'react';
import { He, cn } from '@/components/ui';
import { tr } from '@/i18n';
import { checkSentence } from '@/services/answers';
import type { BuilderQuestion } from '../engine/types';
import type { ExerciseProps } from './shared';

export function BuilderExercise({
  question: q,
  locked,
  result,
  registerCheck,
}: ExerciseProps<BuilderQuestion>) {
  // Store tile indexes so duplicate words are handled correctly.
  const [chosen, setChosen] = useState<number[]>([]);

  useEffect(() => {
    registerCheck(
      chosen.length === 0
        ? null
        : () => {
            const words = chosen.map((i) => q.tiles[i] ?? '');
            const v = checkSentence(words, q.accepted);
            return {
              correct: v.correct,
              userAnswer: words.join(' '),
              expected: q.displayAnswer,
              note: v.note,
              usedHint: false,
            };
          },
    );
  }, [chosen, q, registerCheck]);

  const add = (i: number) => !locked && setChosen((c) => (c.includes(i) ? c : [...c, i]));
  const remove = (i: number) => !locked && setChosen((c) => c.filter((x) => x !== i));

  return (
    <div className="space-y-6">
      <p className="text-center text-2xl font-semibold sm:text-3xl">{q.prompt}</p>
      <div
        dir="rtl"
        lang="he"
        aria-label={tr('Ваше предложение', 'Your sentence')}
        className={cn(
          'flex min-h-20 flex-wrap content-start items-start gap-2 rounded-2xl border-2 border-dashed p-3',
          result
            ? result.correct
              ? 'border-brand-400 bg-brand-50 dark:bg-brand-950/30'
              : 'border-red-300 bg-red-50 dark:bg-red-950/30'
            : 'border-ink-200 dark:border-ink-700',
        )}
      >
        {chosen.length === 0 && (
          <span className="muted m-auto text-sm" dir="ltr">
            {tr('Нажимайте на слова ниже — справа налево', 'Tap the words below — right to left')}
          </span>
        )}
        {chosen.map((i) => (
          <button
            key={i}
            type="button"
            disabled={locked}
            onClick={() => remove(i)}
            className="hebrew animate-pop-in rounded-xl border-2 border-ink-200 bg-white px-3 py-2 text-xl shadow-sm dark:border-ink-700 dark:bg-ink-900"
            aria-label={`${tr('Убрать слово', 'Remove word')} ${q.tiles[i]}`}
          >
            {q.tiles[i]}
          </button>
        ))}
      </div>
      <div
        dir="rtl"
        lang="he"
        className="flex flex-wrap justify-center gap-2"
        aria-label={tr('Доступные слова', 'Available words')}
      >
        {q.tiles.map((t, i) => {
          const used = chosen.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={locked || used}
              onClick={() => add(i)}
              className={cn(
                'hebrew rounded-xl border-2 px-3 py-2 text-xl transition',
                used
                  ? 'border-ink-100 bg-ink-100 text-transparent dark:border-ink-800 dark:bg-ink-800'
                  : 'border-ink-200 bg-white shadow-sm hover:border-brand-400 dark:border-ink-700 dark:bg-ink-900',
              )}
              aria-label={
                used ? tr('Слово использовано', 'Word used') : `${tr('Добавить слово', 'Add word')} ${t}`
              }
            >
              {t}
            </button>
          );
        })}
      </div>
      {result && !result.correct && (
        <p className="text-center">
          <span className="muted text-sm">{tr('Правильно:', 'Correct:')} </span>
          <He className="text-xl font-semibold">{q.displayAnswer}</He>
        </p>
      )}
    </div>
  );
}
