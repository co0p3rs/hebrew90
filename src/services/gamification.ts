import type { DailyActivity } from '@/types';
import { addDays, toDateKey } from '@/utils/date';

export const XP = {
  correctAnswer: 10,
  correctWithHint: 5,
  flashcardKnown: 5,
  flashcardUnknown: 1,
  perfectSessionBonus: 20,
  sessionCompleteBonus: 5,
  lessonFirstCompletionBonus: 50,
  conversationCompleteBonus: 15,
} as const;

export function xpForAnswer(correct: boolean, usedHint: boolean): number {
  if (!correct) return 0;
  return usedHint ? XP.correctWithHint : XP.correctAnswer;
}

export function sessionBonus(total: number, correctFirstTry: number): number {
  if (total === 0) return 0;
  return XP.sessionCompleteBonus + (correctFirstTry === total ? XP.perfectSessionBonus : 0);
}

/** Level n needs 50·n·(n+1) total XP: 100, 300, 600, 1000, … */
export function levelFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
} {
  let level = 1;
  while (50 * level * (level + 1) <= totalXp) level++;
  const currentLevelXp = level === 1 ? 0 : 50 * (level - 1) * level;
  const nextLevelXp = 50 * level * (level + 1);
  const progress = (totalXp - currentLevelXp) / (nextLevelXp - currentLevelXp);
  return { level, currentLevelXp, nextLevelXp, progress: Math.min(1, Math.max(0, progress)) };
}

export function isActiveDay(a: DailyActivity | undefined): boolean {
  return !!a && (a.xp > 0 || a.exercises > 0);
}

/**
 * Current streak: consecutive active days ending today, or ending yesterday
 * if today has no activity yet (the streak is not lost until the day is over).
 */
export function currentStreak(activeDates: Iterable<string>, today: string = toDateKey()): number {
  const set = new Set(activeDates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(activeDates: Iterable<string>): number {
  const sorted = [...new Set(activeDates)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function accuracy(correct: number, incorrect: number): number {
  const total = correct + incorrect;
  return total === 0 ? 0 : correct / total;
}

export function programDay(startDate: string, today: string = toDateKey()): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  const s = Date.UTC(sy ?? 1970, (sm ?? 1) - 1, sd ?? 1);
  const t = Date.UTC(ty ?? 1970, (tm ?? 1) - 1, td ?? 1);
  const diff = Math.round((t - s) / 86_400_000);
  return Math.min(90, Math.max(1, diff + 1));
}
