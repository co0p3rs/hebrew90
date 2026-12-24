import { useEffect, useMemo, useRef, useState } from 'react';
import { He, cn } from '@/components/ui';
import { useSpeech } from '@/hooks/useSpeech';
import { shuffle } from '@/utils/random';
import type { MatchingQuestion } from '../engine/types';
import type { ExerciseProps } from './shared';

export function MatchingExercise({
  question: q,
  locked,
  registerCheck,
  onComplete,
}: ExerciseProps<MatchingQuestion>) {
  const left = useMemo(() => shuffle(q.pairs), [q]);
  const right = useMemo(() => shuffle(q.pairs), [q]);
  const [selHe, setSelHe] = useState<string | null>(null);
  const [selRu, setSelRu] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrongFlash, setWrongFlash] = useState<string[]>([]);
  const mistakes = useRef(0);
  const wrongIds = useRef(new Set<string>());
  const done = useRef(false);
  const { available, speak } = useSpeech();

  useEffect(() => {
    registerCheck(null);
  }, [registerCheck]);

  /** Evaluate a pairing as soon as both sides are chosen (synchronously, in the click handler). */
  const attempt = (heId: string | null, ruId: string | null) => {
    if (!heId || !ruId) {
      setSelHe(heId);
      setSelRu(ruId);
      return;
    }
    if (heId === ruId) {
      setMatched((m) => new Set(m).add(heId));
    } else {
      mistakes.current++;
      wrongIds.current.add(heId);
      wrongIds.current.add(ruId);
      setWrongFlash([heId, ruId]);
      setTimeout(() => setWrongFlash([]), 500);
    }
    setSelHe(null);
    setSelRu(null);
  };

  useEffect(() => {
    if (done.current || matched.size !== q.pairs.length) return;
    done.current = true;
    onComplete({
      correct: mistakes.current === 0,
      userAnswer: mistakes.current === 0 ? 'Все пары без ошибок' : `Ошибок: ${mistakes.current}`,
      expected: q.pairs.map((p) => `${p.hebrew} — ${p.russian}`).join('; '),
      usedHint: false,
      mistakes: mistakes.current,
      wrongIds: [...wrongIds.current],
    });
  }, [matched, q.pairs, onComplete]);

  const cell = (id: string, selected: boolean) =>
    cn(
      'option min-h-14 justify-center text-center',
      matched.has(id) && 'option-correct opacity-70',
      selected && 'option-selected',
      wrongFlash.includes(id) && 'option-wrong animate-shake',
    );

  return (
    <div className="space-y-4">
      <p className="muted text-center text-sm">
        Выберите слово на иврите и его перевод. Ошибки не блокируют — просто попробуйте снова.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2" role="group" aria-label="Слова на иврите">
          {left.map((p) => (
            <button
              key={p.id}
              data-pair={p.id}
              disabled={locked || matched.has(p.id)}
              aria-pressed={selHe === p.id}
              onClick={() => {
                attempt(p.id, selRu);
                if (available) void speak(p.hebrew);
              }}
              className={cell(p.id, selHe === p.id)}
            >
              <He className="text-2xl">{p.hebrew}</He>
            </button>
          ))}
        </div>
        <div className="space-y-2" role="group" aria-label="Переводы">
          {right.map((p) => (
            <button
              key={p.id}
              data-pair={p.id}
              disabled={locked || matched.has(p.id)}
              aria-pressed={selRu === p.id}
              onClick={() => attempt(selHe, p.id)}
              className={cell(p.id, selRu === p.id)}
            >
              {p.russian}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
