import { CheckCircle2, Lightbulb, X, XCircle, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFeedback } from '@/components/Feedback';
import { SpeakButton } from '@/components/SpeakButton';
import { ConfirmDialog, He, Mixed, ProgressBar, cn } from '@/components/ui';
import { completeSession, recordAnswer, type SessionResult } from '@/db/progress';
import { tr } from '@/i18n';
import { XP, xpForAnswer } from '@/services/gamification';
import type { Quality } from '@/services/srs';
import type { SessionKind } from '@/types';
import { containsHebrew } from '@/utils/hebrew';
import { shuffle, uid } from '@/utils/random';
import { BuilderExercise } from './components/BuilderExercise';
import { ChoiceExercise } from './components/ChoiceExercise';
import { MatchingExercise } from './components/MatchingExercise';
import { isTypingTarget } from './components/shared';
import { TypeExercise } from './components/TypeExercise';
import type { AnswerResult, Question } from './engine/types';
import { SessionSummary } from './SessionSummary';

const PRODUCTION = new Set(['write-he', 'write-ru', 'listening-type', 'sentence-builder']);

export interface Mistake {
  question: Question;
  userAnswer: string;
  expected: string;
}

interface Props {
  kind: SessionKind;
  lessonId?: string;
  title: string;
  questions: Question[];
  onExit: () => void;
  onPracticeMistakes: (qs: Question[]) => void;
  onRestart?: () => void;
}

function retryCopy(q: Question): Question {
  const copy = { ...q, id: `${q.id}:retry`, isRetry: true } as Question;
  if (copy.kind === 'choice') copy.options = shuffle(copy.options);
  if (copy.kind === 'builder') copy.tiles = shuffle(copy.tiles);
  return copy;
}

export function ExerciseSession({
  kind,
  lessonId,
  title,
  questions,
  onExit,
  onPracticeMistakes,
  onRestart,
}: Props) {
  const sessionId = useMemo(() => uid('session'), []);
  const startedAt = useMemo(() => new Date().toISOString(), []);
  const startMs = useRef(Date.now());
  const questionStart = useRef(Date.now());
  const gradedWords = useRef(new Set<string>());
  const checkFn = useRef<(() => AnswerResult) | null>(null);
  const { announceAchievements, celebrate, toast } = useFeedback();

  const [queue, setQueue] = useState<Question[]>(questions);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [canCheck, setCanCheck] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [xp, setXp] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [summary, setSummary] = useState<SessionResult | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const busy = useRef(false);

  const total = questions.length;
  const q = queue[index];
  const progress = queue.length ? (index + (result ? 1 : 0)) / queue.length : 0;

  const registerCheck = useCallback((fn: (() => AnswerResult) | null) => {
    checkFn.current = fn;
    setCanCheck(!!fn);
  }, []);

  const finalize = useCallback(
    async (answerXp: number, correctCount: number) => {
      try {
        const res = await completeSession({
          id: sessionId,
          kind,
          lessonId,
          startedAt,
          total,
          correctFirstTry: correctCount,
          answerXp,
          durationSec: (Date.now() - startMs.current) / 1000,
        });
        setSummary(res);
        if (res.session.perfect || kind === 'lesson') celebrate();
        announceAchievements(res.unlocked);
      } catch (e) {
        toast({
          tone: 'error',
          title: tr('Не удалось сохранить итог занятия', 'Could not save the session results'),
          body: (e as Error).message,
        });
      }
    },
    [sessionId, kind, lessonId, startedAt, total, celebrate, announceAchievements, toast],
  );

  const submit = useCallback(
    async (r: AnswerResult) => {
      if (!q || result || busy.current) return;
      busy.current = true;
      const res = { ...r, usedHint: hintShown };
      setResult(res);

      const gained = q.isRetry ? (res.correct ? XP.correctWithHint : 0) : xpForAnswer(res.correct, hintShown);
      setXp((x) => x + gained);
      if (!q.isRetry && res.correct) setFirstTryCorrect((c) => c + 1);
      if (!res.correct && !q.isRetry) {
        setMistakes((m) => [...m, { question: q, userAnswer: res.userAnswer, expected: res.expected }]);
        setQueue((qs) => [...qs, retryCopy(q)]);
      }

      // SM-2: grade each word once per session (on its first appearance).
      const grades: { wordId: string; quality: Quality }[] = [];
      if (!q.isRetry) {
        if (q.kind === 'matching') {
          for (const p of q.pairs) {
            if (!p.wordId || gradedWords.current.has(p.wordId)) continue;
            grades.push({ wordId: p.wordId, quality: res.wrongIds?.includes(p.id) ? 2 : 4 });
          }
        } else {
          const quality: Quality = !res.correct ? 1 : hintShown ? 3 : PRODUCTION.has(q.type) ? 5 : 4;
          for (const w of q.wordIds) if (!gradedWords.current.has(w)) grades.push({ wordId: w, quality });
        }
        grades.forEach((g) => gradedWords.current.add(g.wordId));
      }

      try {
        await recordAnswer({
          sessionId,
          questionKey: q.id,
          exerciseType: q.type,
          wordIds: q.wordIds,
          correct: res.correct,
          xp: gained,
          durationMs: Date.now() - questionStart.current,
          prompt: q.kind === 'matching' ? q.title : q.prompt,
          userAnswer: res.userAnswer,
          expectedAnswer: res.expected,
          grades,
          letter: q.letter,
        });
      } catch (e) {
        toast({
          tone: 'error',
          title: tr('Ответ не сохранён', 'Answer not saved'),
          body: (e as Error).message,
        });
      } finally {
        busy.current = false;
      }
    },
    [q, result, hintShown, sessionId, toast],
  );

  const check = useCallback(() => {
    if (checkFn.current && !result) void submit(checkFn.current());
  }, [submit, result]);

  const next = useCallback(() => {
    if (!result) return;
    if (index + 1 >= queue.length) {
      void finalize(xp, firstTryCorrect);
      return;
    }
    setIndex((i) => i + 1);
    setResult(null);
    setHintShown(false);
    checkFn.current = null;
    setCanCheck(false);
    questionStart.current = Date.now();
  }, [result, index, queue.length, finalize, xp, firstTryCorrect]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (summary || confirmExit) return;
      if (e.key === 'Enter' && !isTypingTarget(e.target)) {
        const el = e.target as HTMLElement | null;
        if (el?.tagName === 'BUTTON' && !result && el.getAttribute('role') !== 'radio') return;
        e.preventDefault();
        if (result) next();
        else check();
      } else if (e.key === 'Escape') {
        setConfirmExit(true);
      } else if (
        (e.key === 'h' || e.key === 'р') &&
        !isTypingTarget(e.target) &&
        !result &&
        q &&
        'hint' in q &&
        q.hint
      ) {
        setHintShown(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [check, next, result, summary, confirmExit, q]);

  // After feedback, Enter inside a text field should advance (field is disabled, so focus the page).
  useEffect(() => {
    if (result) (document.activeElement as HTMLElement | null)?.blur?.();
  }, [result]);

  if (summary) {
    return (
      <SessionSummary
        title={title}
        result={summary}
        total={total}
        correctFirstTry={firstTryCorrect}
        answerXp={xp}
        mistakes={mistakes}
        onExit={onExit}
        onPracticeMistakes={() => onPracticeMistakes(mistakes.map((m) => m.question))}
        onRestart={onRestart}
      />
    );
  }

  if (!q) return null;

  const feedbackHasHebrew = result ? containsHebrew(result.expected) : false;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-2rem)] max-w-2xl flex-col">
      <div className="flex items-center gap-3 py-3">
        <button
          className="btn-ghost btn-sm"
          onClick={() => setConfirmExit(true)}
          aria-label={tr('Выйти из занятия', 'Leave session')}
        >
          <X size={20} />
        </button>
        <ProgressBar value={progress} label={tr('Прогресс занятия', 'Session progress')} className="flex-1" />
        <span
          className="flex items-center gap-1 text-sm font-bold text-amber-600 dark:text-amber-400"
          aria-label={`${tr('Опыт за занятие', 'Session XP')}: ${xp}`}
        >
          <Zap size={16} /> {xp}
        </span>
      </div>
      <div className="muted flex items-center justify-between text-xs">
        <span>
          {q.isRetry
            ? tr('Повторяем ошибку', 'Retrying a mistake')
            : tr(
                `Вопрос ${Math.min(index + 1, total)} из ${total}`,
                `Question ${Math.min(index + 1, total)} of ${total}`,
              )}
        </span>
        <span className="hidden sm:inline">
          <span className="kbd">Enter</span> {tr('проверить', 'check')} · <span className="kbd">1–4</span>{' '}
          {tr('выбор', 'choose')} · <span className="kbd">H</span> {tr('подсказка', 'hint')} ·{' '}
          <span className="kbd">Esc</span> {tr('выход', 'exit')}
        </span>
      </div>

      <main className="flex-1 py-6" aria-live="polite">
        <h2 className="mb-6 text-lg font-bold text-ink-700 dark:text-ink-200">{q.title}</h2>
        <div key={q.id}>
          {q.kind === 'choice' && (
            <ChoiceExercise
              question={q}
              locked={!!result}
              result={result}
              registerCheck={registerCheck}
              onComplete={submit}
            />
          )}
          {q.kind === 'type' && (
            <TypeExercise
              question={q}
              locked={!!result}
              result={result}
              registerCheck={registerCheck}
              onComplete={submit}
              onSubmitRequest={() => (result ? next() : check())}
            />
          )}
          {q.kind === 'builder' && (
            <BuilderExercise
              question={q}
              locked={!!result}
              result={result}
              registerCheck={registerCheck}
              onComplete={submit}
            />
          )}
          {q.kind === 'matching' && (
            <MatchingExercise
              question={q}
              locked={!!result}
              result={result}
              registerCheck={registerCheck}
              onComplete={submit}
            />
          )}
        </div>
        {q.hint && !result && (
          <div className="mt-6">
            {hintShown ? (
              <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                <Lightbulb size={18} className="mt-0.5 shrink-0" /> <Mixed text={q.hint} />
              </p>
            ) : (
              <button className="btn-ghost btn-sm" onClick={() => setHintShown(true)}>
                <Lightbulb size={16} /> {tr('Подсказка', 'Hint')}
              </button>
            )}
          </div>
        )}
      </main>

      <div
        className={cn(
          'sticky bottom-0 -mx-4 border-t px-4 pb-4 pt-4 sm:mx-0 sm:rounded-t-3xl safe-bottom',
          !result && 'border-ink-100 bg-ink-50/95 backdrop-blur dark:border-ink-800 dark:bg-ink-950/95',
          result?.correct &&
            'animate-slide-up border-brand-200 bg-brand-50 dark:border-brand-900 dark:bg-brand-950',
          result &&
            !result.correct &&
            'animate-slide-up border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950',
        )}
      >
        {result && (
          <div className="mb-4 flex items-start gap-3" role="status">
            {result.correct ? (
              <CheckCircle2 className="shrink-0 text-brand-600" size={28} />
            ) : (
              <XCircle className="shrink-0 text-red-600" size={28} />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div
                className={cn(
                  'text-lg font-bold',
                  result.correct ? 'text-brand-800 dark:text-brand-200' : 'text-red-800 dark:text-red-200',
                )}
              >
                {result.correct
                  ? q.kind === 'matching'
                    ? tr('Все пары найдены!', 'All pairs found!')
                    : tr('Верно!', 'Correct!')
                  : q.kind === 'matching'
                    ? tr('Готово, но были ошибки', 'Done, with some mistakes')
                    : tr('Неверно', 'Incorrect')}
              </div>
              {!result.correct && q.kind !== 'matching' && (
                <div className="text-sm">
                  {tr('Правильный ответ:', 'Correct answer:')}{' '}
                  {feedbackHasHebrew ? (
                    <He className="text-xl font-semibold">{result.expected}</He>
                  ) : (
                    <strong>{result.expected}</strong>
                  )}
                </div>
              )}
              {result.note && (
                <div className="text-sm">
                  <Mixed text={result.note} />
                </div>
              )}
              {q.explanation && (
                <div className="muted text-sm">
                  <Mixed text={q.explanation} />
                </div>
              )}
            </div>
            {q.audio && <SpeakButton text={q.audio} size="sm" />}
          </div>
        )}
        <div className="flex gap-3">
          {!result && q.kind !== 'matching' && (
            <button
              className="btn-secondary flex-1 sm:flex-none"
              onClick={() =>
                void submit({
                  correct: false,
                  userAnswer: tr('(пропущено)', '(skipped)'),
                  expected: q.kind === 'choice' ? q.answer : 'displayAnswer' in q ? q.displayAnswer : '',
                  usedHint: hintShown,
                })
              }
            >
              {tr('Не знаю', "I don't know")}
            </button>
          )}
          {result ? (
            <button className="btn-primary flex-1" onClick={next} autoFocus>
              {tr('Продолжить', 'Continue')}
            </button>
          ) : (
            q.kind !== 'matching' && (
              <button className="btn-primary flex-1" onClick={check} disabled={!canCheck}>
                {tr('Проверить', 'Check')}
              </button>
            )
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmExit}
        title={tr('Выйти из занятия?', 'Leave the session?')}
        confirmLabel={tr('Выйти', 'Leave')}
        onCancel={() => setConfirmExit(false)}
        onConfirm={onExit}
      >
        {tr(
          'Ваши ответы уже сохранены, а интервалы повторения обновлены. Бонус за завершение занятия начисляется только при прохождении до конца.',
          'Your answers are already saved and review intervals updated. The completion bonus is only awarded if you finish the session.',
        )}
      </ConfirmDialog>
    </div>
  );
}
