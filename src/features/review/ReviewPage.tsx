import { useLiveQuery } from 'dexie-react-hooks';
import { Brain, CalendarClock, Dumbbell, Layers, Repeat, Sparkles, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { He, PageHeader, StatTile } from '@/components/ui';
import { db } from '@/db/database';
import { isDue, MASTERY_LABELS, masteryOf, sortForReview } from '@/services/srs';
import { addDays, formatDayMonth, formatRelativeDue, toDateKey, weekdayShort } from '@/utils/date';

export function ReviewPage() {
  const data = useLiveQuery(
    async () => ({ words: await db.vocabulary.toArray(), reviews: await db.reviews.toArray() }),
    [],
  );
  if (!data) return null;
  const now = new Date();
  const byId = new Map(data.words.map((w) => [w.id, w]));
  const due = sortForReview(data.reviews.filter((r) => isDue(r, now) && byId.has(r.wordId)));
  const learning = data.reviews.filter((r) => masteryOf(r) === 'learning').length;
  const newCount = data.words.filter((w) => !data.reviews.some((r) => r.wordId === w.id)).length;
  const favorites = data.words.filter((w) => w.favorite).length;

  const today = toDateKey(now);
  const upcoming = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i);
    const count = data.reviews.filter(
      (r) => r.nextReviewAt && toDateKey(new Date(r.nextReviewAt)) === d && (i > 0 || !isDue(r, now)),
    ).length;
    return { d, count };
  });
  const maxUp = Math.max(1, ...upcoming.map((u) => u.count));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Умное повторение"
        subtitle="Интервальное повторение по алгоритму SM-2: трудные слова возвращаются чаще, лёгкие — реже."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile icon={<Repeat size={20} />} label="Пора повторить" value={due.length} tone="amber" />
        <StatTile icon={<Brain size={20} />} label="В изучении" value={learning} tone="violet" />
        <StatTile icon={<Sparkles size={20} />} label="Новые слова" value={newCount} tone="sky" />
      </div>

      <section className="card space-y-4">
        <div>
          <h2 className="text-lg font-bold">Ежедневное повторение</h2>
          <p className="muted text-sm">
            {due.length > 0
              ? `Сегодня запланировано ${due.length} слов. Сессия собирается из вашей истории ответов: сначала самые просроченные и трудные.`
              : 'Сейчас всё повторено. Возвращайтесь позже или потренируйте трудные слова.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/session/review"
            className={due.length ? 'btn-primary' : 'btn-secondary pointer-events-none opacity-50'}
            aria-disabled={!due.length}
          >
            <Repeat size={18} /> Начать повторение
          </Link>
          <Link
            to="/flashcards?source=due"
            className={due.length ? 'btn-secondary' : 'btn-secondary pointer-events-none opacity-50'}
            aria-disabled={!due.length}
          >
            <Layers size={18} /> Карточки к повторению
          </Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Link
          to="/session/practice?filter=weak"
          className="card flex items-center gap-3 transition hover:border-brand-300"
        >
          <Dumbbell className="text-rose-500" />{' '}
          <div>
            <div className="font-semibold">Трудные слова</div>
            <div className="muted text-xs">Больше всего ошибок</div>
          </div>
        </Link>
        <Link
          to="/flashcards?source=all"
          className="card flex items-center gap-3 transition hover:border-brand-300"
        >
          <Layers className="text-sky-500" />{' '}
          <div>
            <div className="font-semibold">Все карточки</div>
            <div className="muted text-xs">{data.words.length} слов</div>
          </div>
        </Link>
        <Link
          to={favorites ? '/session/practice?filter=favorites' : '/vocabulary'}
          className="card flex items-center gap-3 transition hover:border-brand-300"
        >
          <Star className="text-amber-500" />{' '}
          <div>
            <div className="font-semibold">Избранное</div>
            <div className="muted text-xs">
              {favorites ? `${favorites} слов` : 'Отметьте слова звёздочкой'}
            </div>
          </div>
        </Link>
      </section>

      <section className="card">
        <h2 className="mb-4 flex items-center gap-2 font-bold">
          <CalendarClock size={18} /> Предстоящие повторения
        </h2>
        <div className="flex h-36 items-end gap-2" role="list" aria-label="Повторения на ближайшие 7 дней">
          {upcoming.map((u, i) => (
            <div
              key={u.d}
              role="listitem"
              className="flex flex-1 flex-col items-center gap-1"
              aria-label={`${formatDayMonth(u.d)}: ${u.count}`}
            >
              <span className="text-xs font-semibold">{u.count || ''}</span>
              <div
                className="w-full rounded-t-xl bg-brand-400/80 dark:bg-brand-600"
                style={{ height: `${(u.count / maxUp) * 90}px`, minHeight: u.count ? 6 : 2 }}
              />
              <span className="muted text-xs">{i === 0 ? 'Сег.' : weekdayShort(u.d)}</span>
            </div>
          ))}
        </div>
      </section>

      {due.length > 0 && (
        <section className="card">
          <h2 className="mb-3 font-bold">Слова к повторению</h2>
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {due.slice(0, 15).map((r) => {
              const w = byId.get(r.wordId);
              if (!w) return null;
              return (
                <li key={r.wordId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="font-medium">{w.translation}</span>
                    <span className="muted ms-2 text-xs">
                      {MASTERY_LABELS[masteryOf(r)]} · {formatRelativeDue(r.nextReviewAt, now)}
                    </span>
                  </span>
                  <He className="text-xl">{w.hebrew}</He>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
