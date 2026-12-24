import { useLiveQuery } from 'dexie-react-hooks';
import { Brain, CalendarClock, Dumbbell, Layers, Repeat, Sparkles, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { He, PageHeader, StatTile } from '@/components/ui';
import { db } from '@/db/database';
import { deepLoc, tr, trPlural } from '@/i18n';
import { isDue, masteryLabel, masteryOf, sortForReview } from '@/services/srs';
import { addDays, formatDayMonth, formatRelativeDue, toDateKey, weekdayShort } from '@/utils/date';

export function ReviewPage() {
  const data = useLiveQuery(
    async () => ({ words: deepLoc(await db.vocabulary.toArray()), reviews: await db.reviews.toArray() }),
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
        title={tr('Умное повторение', 'Smart review')}
        subtitle={tr(
          'Интервальное повторение по алгоритму SM-2: трудные слова возвращаются чаще, лёгкие — реже.',
          'Spaced repetition with the SM-2 algorithm: hard words come back more often, easy ones less often.',
        )}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          icon={<Repeat size={20} />}
          label={tr('Пора повторить', 'Due now')}
          value={due.length}
          tone="amber"
        />
        <StatTile
          icon={<Brain size={20} />}
          label={tr('В изучении', 'Learning')}
          value={learning}
          tone="violet"
        />
        <StatTile
          icon={<Sparkles size={20} />}
          label={tr('Новые слова', 'New words')}
          value={newCount}
          tone="sky"
        />
      </div>

      <section className="card space-y-4">
        <div>
          <h2 className="text-lg font-bold">{tr('Ежедневное повторение', 'Daily review')}</h2>
          <p className="muted text-sm">
            {due.length > 0
              ? tr(
                  `Сегодня запланировано ${due.length} слов. Сессия собирается из вашей истории ответов: сначала самые просроченные и трудные.`,
                  `${due.length} ${trPlural(due.length, ['', '', ''], ['word', 'words'])} scheduled for today. The session is built from your answer history: most overdue and hardest first.`,
                )
              : tr(
                  'Сейчас всё повторено. Возвращайтесь позже или потренируйте трудные слова.',
                  'You’re all caught up. Come back later or practise your hard words.',
                )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/session/review"
            className={due.length ? 'btn-primary' : 'btn-secondary pointer-events-none opacity-50'}
            aria-disabled={!due.length}
          >
            <Repeat size={18} /> {tr('Начать повторение', 'Start review')}
          </Link>
          <Link
            to="/flashcards?source=due"
            className={due.length ? 'btn-secondary' : 'btn-secondary pointer-events-none opacity-50'}
            aria-disabled={!due.length}
          >
            <Layers size={18} /> {tr('Карточки к повторению', 'Flashcards due')}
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
            <div className="font-semibold">{tr('Трудные слова', 'Hard words')}</div>
            <div className="muted text-xs">{tr('Больше всего ошибок', 'Most mistakes')}</div>
          </div>
        </Link>
        <Link
          to="/flashcards?source=all"
          className="card flex items-center gap-3 transition hover:border-brand-300"
        >
          <Layers className="text-sky-500" />{' '}
          <div>
            <div className="font-semibold">{tr('Все карточки', 'All flashcards')}</div>
            <div className="muted text-xs">
              {tr(
                `${data.words.length} слов`,
                `${data.words.length} ${trPlural(data.words.length, ['', '', ''], ['word', 'words'])}`,
              )}
            </div>
          </div>
        </Link>
        <Link
          to={favorites ? '/session/practice?filter=favorites' : '/vocabulary'}
          className="card flex items-center gap-3 transition hover:border-brand-300"
        >
          <Star className="text-amber-500" />{' '}
          <div>
            <div className="font-semibold">{tr('Избранное', 'Favourites')}</div>
            <div className="muted text-xs">
              {favorites
                ? tr(
                    `${favorites} слов`,
                    `${favorites} ${trPlural(favorites, ['', '', ''], ['word', 'words'])}`,
                  )
                : tr('Отметьте слова звёздочкой', 'Star words to add them')}
            </div>
          </div>
        </Link>
      </section>

      <section className="card">
        <h2 className="mb-4 flex items-center gap-2 font-bold">
          <CalendarClock size={18} /> {tr('Предстоящие повторения', 'Upcoming reviews')}
        </h2>
        <div
          className="flex h-36 items-end gap-2"
          role="list"
          aria-label={tr('Повторения на ближайшие 7 дней', 'Reviews for the next 7 days')}
        >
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
              <span className="muted text-xs">{i === 0 ? tr('Сег.', 'Today') : weekdayShort(u.d)}</span>
            </div>
          ))}
        </div>
      </section>

      {due.length > 0 && (
        <section className="card">
          <h2 className="mb-3 font-bold">{tr('Слова к повторению', 'Words to review')}</h2>
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {due.slice(0, 15).map((r) => {
              const w = byId.get(r.wordId);
              if (!w) return null;
              return (
                <li key={r.wordId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="font-medium">{w.translation}</span>
                    <span className="muted ms-2 text-xs">
                      {masteryLabel(masteryOf(r))} · {formatRelativeDue(r.nextReviewAt, now)}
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
