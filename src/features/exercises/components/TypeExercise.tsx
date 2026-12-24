import { useEffect, useRef, useState } from 'react';
import { HebrewInput, type HebrewInputHandle } from '@/components/HebrewInput';
import { useSettings } from '@/hooks/useSettings';
import { checkHebrewAnswer, checkRussianAnswer } from '@/services/answers';
import type { TypeQuestion } from '../engine/types';
import { Prompt } from './Prompt';
import type { ExerciseProps } from './shared';

export function TypeExercise({
  question: q,
  locked,
  result,
  registerCheck,
  onSubmitRequest,
}: ExerciseProps<TypeQuestion> & { onSubmitRequest: () => void }) {
  const settings = useSettings();
  const [value, setValue] = useState('');
  const heRef = useRef<HebrewInputHandle>(null);

  useEffect(() => {
    registerCheck(
      value.trim() === ''
        ? null
        : () => {
            const v =
              q.answerLang === 'he'
                ? checkHebrewAnswer(value, q.accepted)
                : checkRussianAnswer(value, q.accepted);
            return v.correct
              ? { correct: true, userAnswer: value, expected: q.displayAnswer, note: v.note, usedHint: false }
              : {
                  correct: false,
                  userAnswer: value,
                  expected: q.displayAnswer,
                  note: v.note,
                  usedHint: false,
                };
          },
    );
  }, [value, q, registerCheck]);

  const tone = result ? (result.correct ? 'correct' : 'wrong') : 'neutral';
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
      />
      {q.answerLang === 'he' ? (
        <HebrewInput
          ref={heRef}
          value={value}
          onChange={setValue}
          onEnter={onSubmitRequest}
          disabled={locked}
          showKeyboard={settings.exercise.showHebrewKeyboard}
          mapPhysical={settings.exercise.mapPhysicalKeyboard}
          placeholder="Пишите на иврите…"
          ariaLabel="Ответ на иврите"
          autoFocus
          tone={tone}
        />
      ) : (
        <input
          className={`input text-xl ${tone === 'correct' ? 'border-brand-500 bg-brand-50 dark:bg-brand-950/40' : tone === 'wrong' ? 'border-red-400 bg-red-50 dark:bg-red-950/40' : ''}`}
          lang="ru"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          aria-label="Ответ на русском"
          placeholder="Ответ по-русски…"
          disabled={locked}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onSubmitRequest();
            }
          }}
        />
      )}
    </div>
  );
}
