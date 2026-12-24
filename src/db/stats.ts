import { LETTERS } from '@/data/alphabet';
import { BUILT_IN_DIALOGUES } from '@/data/conversations';
import { deepLoc } from '@/i18n';
import type { AchievementStats } from '@/services/achievements';
import { accuracy, currentStreak, isActiveDay, levelFromXp, longestStreak } from '@/services/gamification';
import { isDue, isLearned, masteryOf, MASTERY_ORDER } from '@/services/srs';
import type { DailyActivity, MasteryLevel, ReviewState, StudySession, VocabularyItem } from '@/types';
import { toDateKey } from '@/utils/date';
import { db } from './database';

export const LETTER_MASTERY_THRESHOLD = 3;

export interface OverviewStats {
  totalXp: number;
  todayXp: number;
  level: ReturnType<typeof levelFromXp>;
  currentStreak: number;
  longestStreak: number;
  wordsTotal: number;
  wordsLearned: number;
  wordsDue: number;
  totalCorrect: number;
  totalIncorrect: number;
  accuracy: number;
  totalExercises: number;
  totalStudySeconds: number;
  mastery: Record<MasteryLevel, number>;
  days: DailyActivity[];
}

export function buildOverview(
  days: DailyActivity[],
  words: VocabularyItem[],
  reviews: ReviewState[],
  now: Date = new Date(),
): OverviewStats {
  const today = toDateKey(now);
  const reviewMap = new Map(reviews.map((r) => [r.wordId, r]));
  const active = days.filter(isActiveDay).map((d) => d.date);
  const totalXp = days.reduce((s, d) => s + d.xp, 0);
  const totalCorrect = days.reduce((s, d) => s + d.correct, 0);
  const totalIncorrect = days.reduce((s, d) => s + d.incorrect, 0);
  const mastery = Object.fromEntries(MASTERY_ORDER.map((m) => [m, 0])) as Record<MasteryLevel, number>;
  let learned = 0;
  let due = 0;
  for (const w of words) {
    const r = reviewMap.get(w.id);
    mastery[masteryOf(r)]++;
    if (isLearned(r)) learned++;
    if (isDue(r, now)) due++;
  }
  return {
    totalXp,
    todayXp: days.find((d) => d.date === today)?.xp ?? 0,
    level: levelFromXp(totalXp),
    currentStreak: currentStreak(active, today),
    longestStreak: longestStreak(active),
    wordsTotal: words.length,
    wordsLearned: learned,
    wordsDue: due,
    totalCorrect,
    totalIncorrect,
    accuracy: accuracy(totalCorrect, totalIncorrect),
    totalExercises: days.reduce((s, d) => s + d.exercises, 0),
    totalStudySeconds: days.reduce((s, d) => s + d.studySeconds, 0),
    mastery,
    days,
  };
}

export async function loadOverview(now: Date = new Date()): Promise<OverviewStats> {
  const [days, words, reviews] = await Promise.all([
    db.dailyActivity.toArray(),
    db.vocabulary.toArray(),
    db.reviews.toArray(),
  ]);
  return buildOverview(days, words, reviews, now);
}

export function countLettersMastered(stats: { letter: string; correct: number }[]): number {
  const map = new Map(stats.map((s) => [s.letter, s.correct]));
  return LETTERS.filter((l) => (map.get(l.letter) ?? 0) >= LETTER_MASTERY_THRESHOLD).length;
}

export async function computeAchievementStats(): Promise<AchievementStats> {
  const [overview, sessions, progress, letters] = await Promise.all([
    loadOverview(),
    db.sessions.toArray(),
    db.lessonProgress.toArray(),
    db.letterStats.toArray(),
  ]);
  return {
    wordsLearned: overview.wordsLearned,
    currentStreak: overview.currentStreak,
    longestStreak: overview.longestStreak,
    perfectSessions: sessions.filter((s: StudySession) => s.perfect && s.kind !== 'flashcards').length,
    lessonsCompleted: progress.filter((p) => p.completedAt).length,
    totalXp: overview.totalXp,
    lettersMastered: countLettersMastered(letters),
    totalLetters: LETTERS.length,
    conversationsCompleted: sessions.filter((s) => s.kind === 'conversation').length,
    reviewSessions: sessions.filter((s) => s.kind === 'review' || s.kind === 'flashcards').length,
  };
}

export async function allDialogues() {
  const lessons = await db.lessons.orderBy('day').toArray();
  return deepLoc([...lessons.flatMap((l) => l.dialogues), ...BUILT_IN_DIALOGUES]);
}
