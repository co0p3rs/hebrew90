import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, Clock, Flame, ListChecks, Target, TrendingUp, Zap } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, He, PageHeader, ProgressBar, StatTile, cn } from '@/components/ui';
import { db } from '@/db/database';
import { buildOverview } from '@/db/stats';
import { useSettings } from '@/hooks/useSettings';
import { accuracy, programDay } from '@/services/gamification';
import { MASTERY_LABELS, MASTERY_ORDER } from '@/services/srs';
import { addDays, formatDayMonth, formatDuration, lastNDays, parseDateKey, toDateKey } from '@/utils/date';

const MASTERY_FILL = ['#aebdb6', '#fb7185', '#fbbf24', '#38bdf8', '#16bd5b'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function StatisticsPage() {
  const settings = useSettings();
  const data = useLiveQuery(async () => {
    const [days, words, reviews, lessons, progress] = await Promise.all([
      db.dailyActivity.toArray(),
      db.vocabulary.toArray(),
      db.reviews.toArray(),
      db.lessons.toArray(),
      db.lessonProgress.toArray(),
    ]);
    return { overview: buildOverview(days, words, reviews), words, reviews, lessons, progress };
  }, []);
  if (!data) return null;
  const { overview: o, words, reviews } = data;
  const today = toDateKey();
  const byDate = new Map(o.days.map((d) => [d.date, d]));

  if (o.totalExercises === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Статистика" />
        <EmptyState icon={<BarChart3 />} title="Статистика появится после первых занятий">
          Здесь будут время занятий, точность, рост словаря, освоение слов и календарь активности — только по
          вашим реальным ответам.
        </EmptyState>
      </div>
    );
  }

  const last14 = lastNDays(14).map((d) => ({
    d,
    label: formatDayMonth(d),
    xp: byDate.get(d)?.xp ?? 0,
    min: Math.round((byDate.get(d)?.studySeconds ?? 0) / 60),
  }));
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = addDays(today, -7 * (7 - i));
    const start = addDays(end, -6);
    let xp = 0;
    for (let k = 0; k < 7; k++) xp += byDate.get(addDays(start, k))?.xp ?? 0;
    return { label: formatDayMonth(start), xp };
  });
  const monthMap = new Map<string, number>();
  for (const d of o.days) monthMap.set(d.date.slice(0, 7), (monthMap.get(d.date.slice(0, 7)) ?? 0) + d.xp);
  const months = [...monthMap.entries()]
    .sort()
    .slice(-6)
    .map(([k, xp]) => ({ label: `${MONTHS_SHORT[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`, xp }));

  const learnedDates = reviews
    .map((r) => r.firstLearnedAt)
    .filter((x): x is string => !!x)
    .map((x) => toDateKey(new Date(x)))
    .sort();
  const growthStart = learnedDates[0] ?? today;
  const span = Math.max(
    1,
    Math.min(
      90,
      Math.round((parseDateKey(today).getTime() - parseDateKey(growthStart).getTime()) / 86_400_000) + 1,
    ),
  );
  const growth = Array.from({ length: span }, (_, i) => {
    const d = addDays(growthStart, i);
    return { label: formatDayMonth(d), words: learnedDates.filter((x) => x <= d).length };
  });

  const mastery = MASTERY_ORDER.map((m, i) => ({
    label: MASTERY_LABELS[m],
    value: o.mastery[m],
    fill: MASTERY_FILL[i],
  }));
  const wordMap = new Map(words.map((w) => [w.id, w]));
  const difficult = reviews
    .filter((r) => r.incorrectCount > 0 && wordMap.has(r.wordId))
    .sort((a, b) => b.incorrectCount - a.incorrectCount || a.easeFactor - b.easeFactor)
    .slice(0, 8);
  const catStats = new Map<string, { c: number; i: number }>();
  for (const r of reviews) {
    const w = wordMap.get(r.wordId);
    if (!w) continue;
    const s = catStats.get(w.category) ?? { c: 0, i: 0 };
    s.c += r.correctCount;
    s.i += r.incorrectCount;
    catStats.set(w.category, s);
  }
  const categories = [...catStats.entries()]
    .filter(([, s]) => s.c + s.i >= 3)
    .map(([name, s]) => ({ name, acc: accuracy(s.c, s.i), n: s.c + s.i }))
    .sort((a, b) => b.acc - a.acc);

  // Activity calendar: last 18 weeks, Monday-first columns.
  const calStart = (() => {
    let d = addDays(today, -7 * 17);
    while (parseDateKey(d).getDay() !== 1) d = addDays(d, -1);
    return d;
  })();
  const calDays: string[] = [];
  for (let d = calStart; d <= today; d = addDays(d, 1)) calDays.push(d);
  const maxXp = Math.max(1, ...o.days.map((d) => d.xp));
  const level = (xp: number) =>
    xp === 0 ? 0 : xp < maxXp * 0.25 ? 1 : xp < maxXp * 0.5 ? 2 : xp < maxXp * 0.75 ? 3 : 4;
  const LEVEL_CLS = [
    'bg-ink-100 dark:bg-ink-800',
    'bg-brand-200 dark:bg-brand-900',
    'bg-brand-300 dark:bg-brand-700',
    'bg-brand-500',
    'bg-brand-700 dark:bg-brand-400',
  ];

  const day = programDay(settings.startDate);
  const completedLessons = data.progress.filter((p) => p.completedAt).length;
  const todaySec = byDate.get(today)?.studySeconds ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Статистика" subtitle="Только реальные данные ваших занятий на этом устройстве." />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          icon={<Clock size={20} />}
          label="Время занятий"
          value={formatDuration(o.totalStudySeconds)}
          hint={`Сегодня: ${formatDuration(todaySec)}`}
          tone="sky"
        />
        <StatTile
          icon={<ListChecks size={20} />}
          label="Упражнений"
          value={o.totalExercises}
          hint={`✓ ${o.totalCorrect} · ✗ ${o.totalIncorrect}`}
        />
        <StatTile
          icon={<Target size={20} />}
          label="Точность"
          value={`${Math.round(o.accuracy * 100)}%`}
          tone="violet"
        />
        <StatTile
          icon={<Flame size={20} />}
          label="Серия"
          value={`${o.currentStreak} дн.`}
          hint={`Рекорд: ${o.longestStreak} дн.`}
          tone="rose"
        />
      </div>

      <section className="card space-y-3">
        <h2 className="flex items-center gap-2 font-bold">
          <TrendingUp size={18} /> Прогресс к цели 90 дней
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="muted text-xs">День программы</div>
            <div className="text-xl font-bold">{day} / 90</div>
            <ProgressBar value={day / 90} className="mt-1 h-2" tone="amber" />
          </div>
          <div>
            <div className="muted text-xs">Пройдено уроков</div>
            <div className="text-xl font-bold">
              {completedLessons} / {data.lessons.length} доступных
            </div>
            <ProgressBar
              value={data.lessons.length ? completedLessons / data.lessons.length : 0}
              className="mt-1 h-2"
            />
          </div>
          <div>
            <div className="muted text-xs">Уровень</div>
            <div className="text-xl font-bold">
              {o.level.level} · {o.totalXp} XP
            </div>
            <ProgressBar value={o.level.progress} className="mt-1 h-2" label="До следующего уровня" />
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <Zap size={18} /> XP за 14 дней
          </h2>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={last14}>
                <CartesianGrid vertical={false} strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'currentColor' }} interval={1} />
                <YAxis width={32} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <Tooltip />
                <Bar dataKey="xp" name="XP" fill="#16bd5b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <Clock size={18} /> Минуты занятий за 14 дней
          </h2>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={last14}>
                <CartesianGrid vertical={false} strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'currentColor' }} interval={1} />
                <YAxis width={32} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <Tooltip />
                <Bar dataKey="min" name="Минуты" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 font-bold">XP по неделям</h2>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={weeks}>
                <CartesianGrid vertical={false} strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'currentColor' }} />
                <YAxis width={32} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <Tooltip />
                <Bar dataKey="xp" name="XP" fill="#0c9b48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 font-bold">XP по месяцам</h2>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={months}>
                <CartesianGrid vertical={false} strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'currentColor' }} />
                <YAxis width={40} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <Tooltip />
                <Bar dataKey="xp" name="XP" fill="#a78bfa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 font-bold">Рост словаря (выученные слова)</h2>
          <div className="h-52">
            <ResponsiveContainer>
              <AreaChart data={growth}>
                <CartesianGrid vertical={false} strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'currentColor' }} />
                <YAxis width={32} allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <Tooltip />
                <Area dataKey="words" name="Слов" stroke="#16bd5b" fill="#16bd5b" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2 className="mb-3 font-bold">Уровни освоения слов</h2>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={mastery} layout="vertical">
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={80}
                  tick={{ fontSize: 12, fill: 'currentColor' }}
                />
                <Tooltip />
                <Bar dataKey="value" name="Слов" radius={[0, 6, 6, 0]}>
                  {mastery.map((m) => (
                    <Cell key={m.label} fill={m.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="mb-3 font-bold">Календарь активности</h2>
        <div className="overflow-x-auto">
          <div
            className="grid grid-flow-col grid-rows-7 gap-1"
            style={{ width: 'max-content' }}
            role="img"
            aria-label="Календарь активности за последние 18 недель"
          >
            {calDays.map((d) => {
              const xp = byDate.get(d)?.xp ?? 0;
              return (
                <div
                  key={d}
                  title={`${formatDayMonth(d)}: ${xp} XP`}
                  className={cn('h-3.5 w-3.5 rounded-[4px]', LEVEL_CLS[level(xp)])}
                />
              );
            })}
          </div>
        </div>
        <div className="muted mt-2 flex items-center gap-1 text-xs">
          Меньше{' '}
          {LEVEL_CLS.map((c) => (
            <span key={c} className={cn('h-3 w-3 rounded-[3px]', c)} />
          ))}{' '}
          Больше
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-bold">Самые трудные слова</h2>
          {difficult.length === 0 ? (
            <p className="muted text-sm">Пока ошибок нет — отлично!</p>
          ) : (
            <ul className="divide-y divide-ink-100 dark:divide-ink-800">
              {difficult.map((r) => {
                const w = wordMap.get(r.wordId);
                return (
                  <li key={r.wordId} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      <span className="font-medium">{w?.translation}</span>{' '}
                      <span className="muted">
                        · ошибок {r.incorrectCount}, верно {r.correctCount}
                      </span>
                    </span>
                    <He className="text-lg">{w?.hebrew}</He>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="card">
          <h2 className="mb-3 font-bold">Сильные категории</h2>
          {categories.length === 0 ? (
            <p className="muted text-sm">Нужно больше ответов (минимум 3 в категории).</p>
          ) : (
            <ul className="space-y-3">
              {categories.map((c) => (
                <li key={c.name} className="text-sm">
                  <div className="mb-1 flex justify-between">
                    <span>{c.name}</span>
                    <span className="font-semibold">
                      {Math.round(c.acc * 100)}% · {c.n} отв.
                    </span>
                  </div>
                  <ProgressBar value={c.acc} className="h-2" label={c.name} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
