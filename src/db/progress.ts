import { ACHIEVEMENTS, newlyUnlocked, type AchievementDef } from '@/services/achievements';
import { XP, sessionBonus } from '@/services/gamification';
import { initialReviewState, schedule, type Quality } from '@/services/srs';
import type { DailyActivity, ExerciseType, SessionKind, StudySession } from '@/types';
import { toDateKey } from '@/utils/date';
import { tr } from '@/i18n';
import { db } from './database';
import { computeAchievementStats } from './stats';

/** Per-answer study time is capped so an idle tab does not inflate statistics. */
export const MAX_ANSWER_SECONDS = 120;

export function emptyDay(date: string): DailyActivity {
  return { date, xp: 0, exercises: 0, correct: 0, incorrect: 0, studySeconds: 0, sessions: 0 };
}

export interface AnswerInput {
  sessionId: string;
  /** Unique within the session; makes recording idempotent (double clicks, re-renders). */
  questionKey: string;
  exerciseType: ExerciseType;
  wordIds: string[];
  correct: boolean;
  xp: number;
  durationMs: number;
  prompt: string;
  userAnswer: string;
  expectedAnswer: string;
  /** SM-2 grades to apply (normally once per word per session). */
  grades?: { wordId: string; quality: Quality }[];
  letter?: string;
  now?: Date;
}

export async function recordAnswer(input: AnswerInput): Promise<{ recorded: boolean }> {
  const now = input.now ?? new Date();
  const date = toDateKey(now);
  const id = `${input.sessionId}:${input.questionKey}`;
  return db.transaction('rw', [db.attempts, db.dailyActivity, db.reviews, db.letterStats], async () => {
    if (await db.attempts.get(id)) return { recorded: false };
    const seconds = Math.min(MAX_ANSWER_SECONDS, Math.max(0, input.durationMs / 1000));
    await db.attempts.add({
      id,
      sessionId: input.sessionId,
      at: now.toISOString(),
      date,
      exerciseType: input.exerciseType,
      wordIds: input.wordIds,
      correct: input.correct,
      xp: input.xp,
      durationMs: Math.round(seconds * 1000),
      prompt: input.prompt,
      userAnswer: input.userAnswer,
      expectedAnswer: input.expectedAnswer,
    });

    const day = (await db.dailyActivity.get(date)) ?? emptyDay(date);
    await db.dailyActivity.put({
      ...day,
      xp: day.xp + input.xp,
      exercises: day.exercises + 1,
      correct: day.correct + (input.correct ? 1 : 0),
      incorrect: day.incorrect + (input.correct ? 0 : 1),
      studySeconds: day.studySeconds + seconds,
    });

    if (input.grades?.length) {
      const ids = input.grades.map((g) => g.wordId);
      const states = await db.reviews.bulkGet(ids);
      await db.reviews.bulkPut(
        input.grades.map((g, i) => schedule(states[i] ?? initialReviewState(g.wordId), g.quality, now)),
      );
    }

    if (input.letter) {
      const s = (await db.letterStats.get(input.letter)) ?? {
        letter: input.letter,
        correct: 0,
        incorrect: 0,
        lastPracticedAt: null,
      };
      await db.letterStats.put({
        ...s,
        correct: s.correct + (input.correct ? 1 : 0),
        incorrect: s.incorrect + (input.correct ? 0 : 1),
        lastPracticedAt: now.toISOString(),
      });
    }
    return { recorded: true };
  });
}

export interface SessionInput {
  id: string;
  kind: SessionKind;
  lessonId?: string;
  startedAt: string;
  total: number;
  correctFirstTry: number;
  answerXp: number;
  durationSec: number;
  now?: Date;
}

export interface SessionResult {
  session: StudySession;
  alreadyRecorded: boolean;
  bonusBreakdown: { label: string; xp: number }[];
  unlocked: AchievementDef[];
}

/**
 * Finalise a session. Idempotent: calling it twice (refresh, double click, reopening the summary)
 * returns the stored session and never awards bonus XP again.
 */
export async function completeSession(input: SessionInput): Promise<SessionResult> {
  const now = input.now ?? new Date();
  const result = await db.transaction('rw', [db.sessions, db.dailyActivity, db.lessonProgress], async () => {
    const existing = await db.sessions.get(input.id);
    if (existing)
      return {
        session: existing,
        alreadyRecorded: true,
        bonusBreakdown: [] as { label: string; xp: number }[],
      };

    const breakdown: { label: string; xp: number }[] = [];
    const base = sessionBonus(input.total, input.correctFirstTry);
    if (input.total > 0)
      breakdown.push({ label: tr('Занятие завершено', 'Session complete'), xp: XP.sessionCompleteBonus });
    if (base > XP.sessionCompleteBonus)
      breakdown.push({ label: tr('Без ошибок', 'No mistakes'), xp: XP.perfectSessionBonus });

    if (input.kind === 'lesson' && input.lessonId) {
      const progress = await db.lessonProgress.get(input.lessonId);
      const acc = input.total ? input.correctFirstTry / input.total : 0;
      const firstCompletion = !progress?.completionBonusAwarded;
      if (firstCompletion)
        breakdown.push({
          label: tr('Первое прохождение урока', 'First lesson completion'),
          xp: XP.lessonFirstCompletionBonus,
        });
      await db.lessonProgress.put({
        lessonId: input.lessonId,
        startedAt: progress?.startedAt ?? input.startedAt,
        completedAt: now.toISOString(),
        timesCompleted: (progress?.timesCompleted ?? 0) + 1,
        bestAccuracy: Math.max(progress?.bestAccuracy ?? 0, acc),
        completionBonusAwarded: true,
      });
    }
    if (input.kind === 'conversation')
      breakdown.push({ label: tr('Диалог завершён', 'Dialogue complete'), xp: XP.conversationCompleteBonus });

    const bonusXp = breakdown.reduce((s, b) => s + b.xp, 0);
    const date = toDateKey(now);
    const session: StudySession = {
      id: input.id,
      kind: input.kind,
      lessonId: input.lessonId,
      startedAt: input.startedAt,
      endedAt: now.toISOString(),
      date,
      total: input.total,
      correct: input.correctFirstTry,
      xp: input.answerXp + bonusXp,
      bonusXp,
      durationSec: Math.round(input.durationSec),
      perfect: input.total > 0 && input.correctFirstTry === input.total,
    };
    await db.sessions.add(session);
    const day = (await db.dailyActivity.get(date)) ?? emptyDay(date);
    await db.dailyActivity.put({ ...day, xp: day.xp + bonusXp, sessions: day.sessions + 1 });
    return { session, alreadyRecorded: false, bonusBreakdown: breakdown };
  });
  const unlocked = await checkAchievements(now);
  return { ...result, unlocked };
}

export async function markLessonStarted(lessonId: string): Promise<void> {
  await db.transaction('rw', db.lessonProgress, async () => {
    if (await db.lessonProgress.get(lessonId)) return;
    await db.lessonProgress.put({
      lessonId,
      startedAt: new Date().toISOString(),
      completedAt: null,
      timesCompleted: 0,
      bestAccuracy: 0,
      completionBonusAwarded: false,
    });
  });
}

export async function checkAchievements(now: Date = new Date()): Promise<AchievementDef[]> {
  const stats = await computeAchievementStats();
  return db.transaction('rw', db.achievements, async () => {
    const have = new Set((await db.achievements.toArray()).map((a) => a.id));
    const fresh = newlyUnlocked(stats, have);
    if (fresh.length)
      await db.achievements.bulkPut(fresh.map((a) => ({ id: a.id, unlockedAt: now.toISOString() })));
    return fresh;
  });
}

export { ACHIEVEMENTS };
