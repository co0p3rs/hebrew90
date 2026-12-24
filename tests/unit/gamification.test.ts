import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, newlyUnlocked, type AchievementStats } from '@/services/achievements';
import {
  accuracy,
  currentStreak,
  levelFromXp,
  longestStreak,
  programDay,
  sessionBonus,
  XP,
  xpForAnswer,
} from '@/services/gamification';

describe('XP', () => {
  it('awards XP only for correct answers', () => {
    expect(xpForAnswer(false, false)).toBe(0);
    expect(xpForAnswer(true, false)).toBe(XP.correctAnswer);
    expect(xpForAnswer(true, true)).toBe(XP.correctWithHint);
  });

  it('adds a perfect-session bonus', () => {
    expect(sessionBonus(0, 0)).toBe(0);
    expect(sessionBonus(10, 9)).toBe(XP.sessionCompleteBonus);
    expect(sessionBonus(10, 10)).toBe(XP.sessionCompleteBonus + XP.perfectSessionBonus);
  });

  it('computes levels', () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
    expect(levelFromXp(300).level).toBe(3);
    expect(levelFromXp(200).progress).toBeCloseTo(0.5);
  });

  it('computes accuracy safely', () => {
    expect(accuracy(0, 0)).toBe(0);
    expect(accuracy(3, 1)).toBe(0.75);
  });
});

describe('streaks', () => {
  it('counts a streak ending today', () => {
    expect(currentStreak(['2026-03-08', '2026-03-09', '2026-03-10'], '2026-03-10')).toBe(3);
  });

  it('keeps yesterday’s streak alive until today is over', () => {
    expect(currentStreak(['2026-03-08', '2026-03-09'], '2026-03-10')).toBe(2);
  });

  it('breaks after a missed day', () => {
    expect(currentStreak(['2026-03-07', '2026-03-08'], '2026-03-10')).toBe(0);
  });

  it('handles month boundaries', () => {
    expect(currentStreak(['2026-02-27', '2026-02-28', '2026-03-01'], '2026-03-01')).toBe(3);
  });

  it('finds the longest streak', () => {
    expect(
      longestStreak(['2026-01-01', '2026-01-02', '2026-01-05', '2026-01-06', '2026-01-07', '2026-01-07']),
    ).toBe(3);
    expect(longestStreak([])).toBe(0);
  });
});

describe('progress', () => {
  it('computes the 90-day program day, clamped', () => {
    expect(programDay('2026-01-01', '2026-01-01')).toBe(1);
    expect(programDay('2026-01-01', '2026-01-31')).toBe(31);
    expect(programDay('2026-01-01', '2027-01-01')).toBe(90);
    expect(programDay('2026-02-01', '2026-01-01')).toBe(1);
  });

  it('unlocks achievements once', () => {
    const stats: AchievementStats = {
      wordsLearned: 12,
      currentStreak: 1,
      longestStreak: 7,
      perfectSessions: 1,
      lessonsCompleted: 1,
      totalXp: 120,
      lettersMastered: 0,
      totalLetters: 27,
      conversationsCompleted: 0,
      reviewSessions: 0,
    };
    const first = newlyUnlocked(stats, new Set()).map((a) => a.id);
    expect(first).toEqual(
      expect.arrayContaining(['first-word', 'words-10', 'streak-7', 'perfect-lesson', 'lesson-1']),
    );
    expect(first).not.toContain('words-50');
    expect(first).not.toContain('alphabet-master');
    expect(newlyUnlocked(stats, new Set(first))).toHaveLength(0);
    expect(ACHIEVEMENTS.map((a) => a.title)).toEqual(
      expect.arrayContaining(['Первое слово', '7 дней подряд', 'Мастер алфавита']),
    );
  });
});
