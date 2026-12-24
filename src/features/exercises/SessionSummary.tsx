import { CheckCircle2, Clock, RotateCcw, Target, Trophy, Zap } from 'lucide-react';
import { Mixed, cn } from '@/components/ui';
import type { SessionResult } from '@/db/progress';
import { tr } from '@/i18n';
import { formatDuration } from '@/utils/date';
import { containsHebrew } from '@/utils/hebrew';
import type { Mistake } from './ExerciseSession';

interface Props {
  title: string;
  result: SessionResult;
  total: number;
  correctFirstTry: number;
  answerXp: number;
  mistakes: Mistake[];
  onExit: () => void;
  onPracticeMistakes: () => void;
  onRestart?: () => void;
}

function Ans({ text, className }: { text: string; className?: string }) {
  return containsHebrew(text) ? (
    <Mixed text={text} className={className} hebrewClassName="text-lg" />
  ) : (
    <span className={cn(className)}>{text}</span>
  );
}

export function SessionSummary({
  title,
  result,
  total,
  correctFirstTry,
  answerXp,
  mistakes,
  onExit,
  onPracticeMistakes,
  onRestart,
}: Props) {
  const acc = total ? Math.round((correctFirstTry / total) * 100) : 0;
  const totalXp = result.alreadyRecorded
    ? result.session.xp
    : answerXp + result.bonusBreakdown.reduce((s, b) => s + b.xp, 0);
  return (
    <div className="mx-auto max-w-2xl animate-pop-in space-y-6 py-6" data-testid="session-summary">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-brand-100 text-brand-600 dark:bg-brand-900/60 dark:text-brand-300">
          {result.session.perfect ? <Trophy size={40} /> : <CheckCircle2 size={40} />}
        </div>
        <h1 className="text-2xl font-bold">
          {result.session.perfect
            ? tr('Идеально! Ни одной ошибки', 'Perfect! No mistakes')
            : tr('Занятие завершено!', 'Session complete!')}
        </h1>
        <p className="muted">{title}</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="card p-4 text-center">
          <Zap className="mx-auto text-amber-500" size={22} />
          <div className="mt-1 text-2xl font-bold" data-testid="summary-xp">
            +{totalXp}
          </div>
          <div className="muted text-xs">XP</div>
        </div>
        <div className="card p-4 text-center">
          <Target className="mx-auto text-brand-600" size={22} />
          <div className="mt-1 text-2xl font-bold" data-testid="summary-accuracy">
            {acc}%
          </div>
          <div className="muted text-xs">{tr('точность', 'accuracy')}</div>
        </div>
        <div className="card p-4 text-center">
          <Clock className="mx-auto text-sky-600" size={22} />
          <div className="mt-1 text-2xl font-bold">{formatDuration(result.session.durationSec)}</div>
          <div className="muted text-xs">{tr('время', 'time')}</div>
        </div>
      </div>

      {result.bonusBreakdown.length > 0 && (
        <div className="card space-y-1 p-4 text-sm">
          <div className="flex justify-between">
            <span>{tr('Правильные ответы', 'Correct answers')}</span>
            <span className="font-semibold">+{answerXp} XP</span>
          </div>
          {result.bonusBreakdown.map((b) => (
            <div key={b.label} className="flex justify-between">
              <span>{b.label}</span>
              <span className="font-semibold">+{b.xp} XP</span>
            </div>
          ))}
        </div>
      )}

      {mistakes.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">
            {tr('Ошибки', 'Mistakes')} ({mistakes.length})
          </h2>
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {mistakes.map((m, i) => (
              <li key={i} className="py-3 text-sm">
                <div className="mb-1 font-medium">
                  {m.question.kind === 'matching' ? m.question.title : <Ans text={m.question.prompt} />}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="muted">{tr('Ваш ответ:', 'Your answer:')}</span>
                  <Ans
                    text={m.userAnswer}
                    className="text-red-700 line-through decoration-1 dark:text-red-300"
                  />
                </div>
                {m.question.kind !== 'matching' && (
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="muted">{tr('Правильно:', 'Correct:')}</span>
                    <Ans text={m.expected} className="font-semibold text-brand-700 dark:text-brand-300" />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        {mistakes.length > 0 && (
          <button className="btn-secondary flex-1" onClick={onPracticeMistakes}>
            <RotateCcw size={18} /> {tr('Повторить ошибки', 'Practise mistakes')}
          </button>
        )}
        {onRestart && (
          <button className="btn-secondary flex-1" onClick={onRestart}>
            <RotateCcw size={18} /> {tr('Ещё раз', 'Again')}
          </button>
        )}
        <button className="btn-primary flex-1" onClick={onExit} autoFocus>
          {tr('Готово', 'Done')}
        </button>
      </div>
    </div>
  );
}
