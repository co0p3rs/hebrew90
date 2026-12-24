import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, CalendarCheck, Flame, PlayCircle, Repeat, Target, Trophy, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { He, ProgressBar, StatTile } from '@/components/ui';
import { db } from '@/db/database';
import { updateSettings } from '@/db/settings';
import { useOverview } from '@/hooks/useOverview';
import { useSettings } from '@/hooks/useSettings';
import { programDay } from '@/services/gamification';
import { isDue } from '@/services/srs';
import {
  formatDateTime,
  formatDayMonth,
  formatRelativeDue,
  lastNDays,
  toDateKey,
  weekdayShort,
} from '@/utils/date';

const KIND_LABEL: Record<string, string> = {
  lesson: 'Урок',
  review: 'Повторение',
  practice: 'Практика',
  mistakes: 'Работа над ошибками',
  flashcards: 'Карточки',
  alphabet: 'Алфавит',
  conversation: 'Диалог',
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}

function Onboarding() {
  const [name, setName] = useState('');
  const [goal, setGoal] = useState(50);
  return (
    <section className="card animate-pop-in space-y-4 border-brand-200 dark:border-brand-900">
      <div>
        <h2 className="text-xl font-bold">Добро пожаловать в Hebrew90!</h2>
        <p className="muted text-sm">
          90 дней разговорного иврита. Всё бесплатно, без регистрации — данные остаются только на этом
          устройстве.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="ob-name">
            Как к вам обращаться?
          </label>
          <input
            id="ob-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Имя (необязательно)"
          />
        </div>
        <div>
          <label className="label" htmlFor="ob-goal">
            Цель на день
          </label>
          <select
            id="ob-goal"
            className="input"
            value={goal}
            onChange={(e) => setGoal(Number(e.target.value))}
          >
            <option value={20}>20 XP — лёгкий темп (~5 мин)</option>
            <option value={50}>50 XP — обычный (~10 мин)</option>
            <option value={100}>100 XP — интенсивный (~20 мин)</option>
            <option value={150}>150 XP — максимум (~30 мин)</option>
          </select>
        </div>
      </div>
      <button
        className="btn-primary"
        onClick={() =>
          void updateSettings({
            name: name.trim(),
            dailyGoalXp: goal,
            onboarded: true,
            startDate: toDateKey(),
          })
        }
      >
        Начать 90-дневный путь
      </button>
    </section>
  );
}

export function DashboardPage() {
  const settings = useSettings();
  const overview = useOverview();
  const data = useLiveQuery(async () => {
    const [lessons, progress, sessions, reviews, words] = await Promise.all([
      db.lessons.orderBy('day').toArray(),
      db.lessonProgress.toArray(),
      db.sessions.orderBy('endedAt').reverse().limit(5).toArray(),
      db.reviews.toArray(),
      db.vocabulary.toArray(),
    ]);
    return { lessons, progress, sessions, reviews, words };
  }, []);

  if (!overview || !data) return null;

  const day = programDay(settings.startDate);
  const done = new Set(data.progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const nextLesson = data.lessons.find((l) => !done.has(l.id)) ?? data.lessons[data.lessons.length - 1];
  const goalProgress = overview.todayXp / settings.dailyGoalXp;
  const days = lastNDays(7);
  const byDate = new Map(overview.days.map((d) => [d.date, d]));
  const week = days.map((d) => ({
    day: weekdayShort(d),
    xp: byDate.get(d)?.xp ?? 0,
    label: formatDayMonth(d),
  }));
  const now = new Date();
  const wordMap = new Map(data.words.map((w) => [w.id, w]));
  const upcoming = data.reviews
    .filter((r) => r.nextReviewAt && wordMap.has(r.wordId))
    .sort((a, b) => Date.parse(a.nextReviewAt ?? '') - Date.parse(b.nextReviewAt ?? ''))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {!settings.onboarded && <Onboarding />}

      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="muted text-sm font-medium">День {day} из 90</p>
          <h1 className="text-2xl font-bold sm:text-3xl">
            {greeting()}
            {settings.name ? `, ${settings.name}` : ''}!{' '}
            <He className="text-brand-600 dark:text-brand-400">שלום</He>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {nextLesson && (
            <Link to={`/lesson/${nextLesson.id}`} className="btn-primary">
              <PlayCircle size={18} /> {done.has(nextLesson.id) ? 'Повторить урок' : 'Продолжить обучение'}
            </Link>
          )}
          <Link
            to={overview.wordsDue ? '/session/review' : '/session/practice?filter=all'}
            className="btn-secondary"
          >
            <Repeat size={18} /> Ежедневная практика
          </Link>
        </div>
      </section>

      <section className="card">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold">
            <Target size={18} className="text-brand-600" /> Цель на сегодня
          </h2>
          <span className="text-sm font-semibold" data-testid="daily-progress">
            {overview.todayXp} / {settings.dailyGoalXp} XP
          </span>
        </div>
        <ProgressBar value={goalProgress} label="Дневная цель" />
        <p className="muted mt-2 text-sm">
          {goalProgress >= 1
            ? 'Цель дня выполнена — отличная работа! Можно продолжать без ограничений.'
            : `Осталось ${Math.max(0, settings.dailyGoalXp - overview.todayXp)} XP до цели дня.`}
        </p>
        <div className="mt-4">
          <div className="muted mb-1 flex justify-between text-xs">
            <span>Прогресс 90-дневного пути</span>
            <span>{day}/90</span>
          </div>
          <ProgressBar value={day / 90} tone="amber" label="Прогресс 90 дней" className="h-2" />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          icon={<Zap size={20} />}
          label="XP сегодня"
          value={overview.todayXp}
          hint={`Всего ${overview.totalXp} · уровень ${overview.level.level}`}
          tone="amber"
        />
        <StatTile
          icon={<Flame size={20} />}
          label="Серия"
          value={`${overview.currentStreak} дн.`}
          hint={`Рекорд: ${overview.longestStreak}`}
          tone="rose"
        />
        <StatTile
          icon={<BookOpen size={20} />}
          label="Выучено слов"
          value={overview.wordsLearned}
          hint={`из ${overview.wordsTotal} · к повтору: ${overview.wordsDue}`}
        />
        <StatTile
          icon={<CalendarCheck size={20} />}
          label="Точность"
          value={
            overview.totalCorrect + overview.totalIncorrect ? `${Math.round(overview.accuracy * 100)}%` : '—'
          }
          hint={`${overview.totalExercises} упражнений`}
          tone="sky"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-bold">Активность за неделю</h2>
          <div className="h-44" aria-label="XP по дням за последнюю неделю" role="img">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week}>
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: 'currentColor' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(22,189,91,0.08)' }}
                  formatter={(v) => [`${String(v)} XP`, 'Опыт']}
                  labelFormatter={(_, p) => String(p?.[0]?.payload?.label ?? '')}
                />
                <Bar dataKey="xp" fill="#16bd5b" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h2 className="mb-3 font-bold">Ближайшие повторения</h2>
          {upcoming.length === 0 ? (
            <p className="muted text-sm">Повторения появятся после первых ответов в уроке.</p>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((r) => {
                const w = wordMap.get(r.wordId);
                return (
                  <li key={r.wordId} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      <He className="text-lg">{w?.hebrew}</He>{' '}
                      <span className="muted">— {w?.translation}</span>
                    </span>
                    <span
                      className={
                        isDue(r, now)
                          ? 'chip bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                          : 'muted text-xs'
                      }
                    >
                      {formatRelativeDue(r.nextReviewAt, now)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Последние занятия</h2>
          <Link to="/achievements" className="btn-ghost btn-sm">
            <Trophy size={16} /> Достижения
          </Link>
        </div>
        {data.sessions.length === 0 ? (
          <p className="muted text-sm">Пока нет завершённых занятий. Начните с урока 1!</p>
        ) : (
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {data.sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium">{KIND_LABEL[s.kind]}</span>
                  {s.lessonId && (
                    <span className="muted"> · {data.lessons.find((l) => l.id === s.lessonId)?.title}</span>
                  )}
                  <span className="muted block text-xs">
                    {formatDateTime(s.endedAt)} · {s.correct}/{s.total} верно
                  </span>
                </span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">+{s.xp} XP</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
