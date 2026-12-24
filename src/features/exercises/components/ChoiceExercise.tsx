import { useEffect, useState } from 'react';
import { He, cn } from '@/components/ui';
import { tr } from '@/i18n';
import { normalizeHebrew } from '@/utils/hebrew';
import type { ChoiceQuestion } from '../engine/types';
import { Prompt } from './Prompt';
import { isTypingTarget, type ExerciseProps } from './shared';

export function ChoiceExercise({
  question: q,
  locked,
  result,
  registerCheck,
}: ExerciseProps<ChoiceQuestion>) {
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    registerCheck(
      selected === null
        ? null
        : () => {
            const correct =
              q.optionsLang === 'he'
                ? normalizeHebrew(selected) === normalizeHebrew(q.answer)
                : selected === q.answer;
            return { correct, userAnswer: selected, expected: q.answer, usedHint: false };
          },
    );
  }, [selected, q, registerCheck]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (locked || isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= q.options.length) {
        e.preventDefault();
        setSelected(q.options[n - 1] ?? null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q.options, locked]);

  return (
    <div className="space-y-6">
      <Prompt
        text={q.prompt}
        lang={q.promptLang}
        sub={q.promptSub}
        audio={q.audio}
        hidden={q.hidePrompt}
        revealed={!!result}
        subIsTranscription={q.type !== 'missing-word'}
        cursive={q.promptCursive}
      />
      <div
        className={cn('grid gap-3', q.options.length > 3 && 'sm:grid-cols-2')}
        role="radiogroup"
        aria-label={tr('Варианты ответа', 'Answer options')}
      >
        {q.options.map((o, i) => {
          const isSel = selected === o;
          const isAnswer = o === q.answer;
          const state = result
            ? isAnswer
              ? 'option-correct'
              : isSel
                ? 'option-wrong'
                : 'opacity-60'
            : isSel
              ? 'option-selected'
              : '';
          return (
            <button
              key={o}
              role="radio"
              aria-checked={isSel}
              disabled={locked}
              onClick={() => setSelected(o)}
              className={cn('option', state, result && !isSel && !isAnswer && 'opacity-60')}
            >
              <span className="kbd shrink-0">{i + 1}</span>
              {q.optionsLang === 'he' ? (
                <He
                  className={cn('flex-1 text-right', q.optionsCursive ? 'font-cursive text-4xl' : 'text-2xl')}
                >
                  {o}
                </He>
              ) : (
                <span className="flex-1">{o}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
