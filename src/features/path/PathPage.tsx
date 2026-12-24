import { useLiveQuery } from 'dexie-react-hooks';
import { Check, FileUp, Lock, Play, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, cn } from '@/components/ui';
import { db } from '@/db/database';
import { MONTHS, ROADMAP } from '@/data/roadmap';
import { useSettings } from '@/hooks/useSettings';
import { programDay } from '@/services/gamification';

export function PathPage() {
  const settings = useSettings();
  const data = useLiveQuery(
    async () => ({ lessons: await db.lessons.toArray(), progress: await db.lessonProgress.toArray() }),
    [],
  );
  if (!data) return null;
  const today = programDay(settings.startDate);
  const byDay = new Map<number, typeof data.lessons>();
  for (const l of data.lessons) byDay.set(l.day, [...(byDay.get(l.day) ?? []), l]);
  const progress = new Map(data.progress.map((p) => [p.lessonId, p]));
  const completed = data.progress.filter((p) => p.completedAt).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Путь обучения"
        subtitle={`90 дней: ${data.lessons.length} ${data.lessons.length === 1 ? 'урок доступен' : 'уроков доступно'}, пройдено ${completed}. Новые уроки добавляются через импорт.`}
        actions={
          <Link className="btn-secondary" to="/import">
            <FileUp size={18} /> Импорт урока
          </Link>
        }
      />
      {MONTHS.map((m) => (
        <section key={m.month} aria-labelledby={`month-${m.month}`}>
          <div className="mb-4">
            <h2 id={`month-${m.month}`} className="text-xl font-bold">
              Месяц {m.month} — {m.title}
            </h2>
            <p className="muted text-sm">{m.subtitle}</p>
          </div>
          <div className="space-y-4">
            {ROADMAP.filter((t) => t.month === m.month).map((t) => (
              <div key={t.title} className="card p-4">
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{t.title}</h3>
                  <span className="muted text-xs">
                    Дни {t.fromDay}–{t.toDay}
                  </span>
                </div>
                <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: t.toDay - t.fromDay + 1 }, (_, i) => t.fromDay + i).map((day) => {
                    const lessons = byDay.get(day) ?? [];
                    if (!lessons.length) {
                      return (
                        <li
                          key={day}
                          className={cn(
                            'flex items-center gap-3 rounded-2xl border border-dashed border-ink-200 p-3 text-sm dark:border-ink-700',
                            day === today && 'border-brand-400',
                          )}
                        >
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-100 text-ink-400 dark:bg-ink-800"
                            aria-hidden
                          >
                            <Lock size={16} />
                          </span>
                          <span>
                            <span className="font-medium text-ink-500 dark:text-ink-400">День {day}</span>
                            <span className="muted block text-xs">Урок ещё не импортирован</span>
                          </span>
                        </li>
                      );
                    }
                    return lessons.map((l) => {
                      const p = progress.get(l.id);
                      const isDone = !!p?.completedAt;
                      return (
                        <li key={l.id}>
                          <Link
                            to={`/lesson/${l.id}`}
                            className={cn(
                              'flex items-center gap-3 rounded-2xl border-2 p-3 text-sm transition hover:-translate-y-0.5',
                              isDone
                                ? 'border-brand-300 bg-brand-50 dark:border-brand-800 dark:bg-brand-950/40'
                                : 'border-brand-500 bg-white shadow-pop dark:bg-ink-900',
                            )}
                          >
                            <span
                              className={cn(
                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white',
                                isDone ? 'bg-brand-500' : 'bg-brand-600',
                              )}
                              aria-hidden
                            >
                              {isDone ? <Check size={18} /> : <Play size={16} />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="font-semibold">
                                День {day}: {l.title}
                              </span>
                              <span className="muted block truncate text-xs">
                                {isDone
                                  ? `Пройден ${p.timesCompleted} раз · лучший результат ${Math.round(p.bestAccuracy * 100)}%`
                                  : 'Доступен'}
                              </span>
                            </span>
                            {isDone && p.bestAccuracy === 1 && (
                              <Star size={16} className="shrink-0 text-amber-500" aria-label="Идеально" />
                            )}
                          </Link>
                        </li>
                      );
                    });
                  })}
                </ol>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
