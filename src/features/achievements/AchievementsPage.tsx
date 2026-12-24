import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BookOpen,
  Flag,
  Flame,
  GraduationCap,
  Languages,
  Library,
  Lock,
  MessagesSquare,
  Repeat,
  Sparkles,
  Sprout,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader, ProgressBar, cn } from '@/components/ui';
import { db } from '@/db/database';
import { ACHIEVEMENTS, achievementText } from '@/services/achievements';
import { useOverview } from '@/hooks/useOverview';
import { tr, trPlural } from '@/i18n';
import { formatDateTime } from '@/utils/date';

const ICONS: Record<string, LucideIcon> = {
  Sprout,
  BookOpen,
  Library,
  GraduationCap,
  Flame,
  Trophy,
  Sparkles,
  Flag,
  Zap,
  Languages,
  MessagesSquare,
  Repeat,
};

export function AchievementsPage() {
  const unlocked = useLiveQuery(() => db.achievements.toArray(), []);
  const records = useLiveQuery(async () => {
    const [sessions, days] = await Promise.all([db.sessions.toArray(), db.dailyActivity.toArray()]);
    return {
      bestDay: days.reduce((m, d) => Math.max(m, d.xp), 0),
      bestSession: sessions.reduce((m, s) => Math.max(m, s.xp), 0),
      perfect: sessions.filter((s) => s.perfect).length,
      sessions: sessions.length,
    };
  }, []);
  const o = useOverview();
  if (!unlocked || !records || !o) return null;
  const map = new Map(unlocked.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr('Достижения', 'Achievements')}
        subtitle={tr(
          `Открыто ${unlocked.length} из ${ACHIEVEMENTS.length}`,
          `${unlocked.length} of ${ACHIEVEMENTS.length} unlocked`,
        )}
      />
      <section className="card space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="font-bold">
            {tr('Уровень', 'Level')} {o.level.level}
          </h2>
          <span className="muted text-sm">
            {o.totalXp} / {o.level.nextLevelXp} XP
          </span>
        </div>
        <ProgressBar value={o.level.progress} label={tr('Прогресс уровня', 'Level progress')} />
      </section>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [tr('Лучший день', 'Best day'), `${records.bestDay} XP`],
          [tr('Лучшее занятие', 'Best session'), `${records.bestSession} XP`],
          [tr('Идеальных занятий', 'Perfect sessions'), records.perfect],
          [
            tr('Рекорд серии', 'Longest streak'),
            tr(
              `${o.longestStreak} дн.`,
              `${o.longestStreak} ${trPlural(o.longestStreak, ['', '', ''], ['day', 'days'])}`,
            ),
          ],
        ].map(([k, v]) => (
          <div key={String(k)} className="card p-4 text-center">
            <div className="text-xl font-bold">{v}</div>
            <div className="muted text-xs">{k}</div>
          </div>
        ))}
      </section>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const got = map.get(a.id);
          const Icon = ICONS[a.icon] ?? Award;
          const text = achievementText(a);
          return (
            <div key={a.id} className={cn('card flex items-center gap-4', !got && 'opacity-60')}>
              <div
                className={cn(
                  'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
                  got
                    ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300'
                    : 'bg-ink-100 text-ink-400 dark:bg-ink-800',
                )}
              >
                {got ? <Icon size={24} /> : <Lock size={20} />}
              </div>
              <div>
                <div className="font-semibold">{text.title}</div>
                <div className="muted text-xs">{text.description}</div>
                {got && (
                  <div className="text-xs text-amber-700 dark:text-amber-300">
                    {formatDateTime(got.unlockedAt)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
