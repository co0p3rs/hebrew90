import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EASE,
  initialReviewState,
  isDue,
  isLearned,
  masteryOf,
  MIN_EASE,
  nextEase,
  schedule,
  sortForReview,
} from '@/services/srs';

const t0 = new Date('2026-01-01T10:00:00Z');
const days = (n: number) => n * 86_400_000;

describe('SM-2 scheduling', () => {
  it('uses 1 day, 6 days, then interval × ease', () => {
    let s = initialReviewState('w');
    s = schedule(s, 4, t0);
    expect(s.repetitions).toBe(1);
    expect(s.intervalDays).toBe(1);
    expect(Date.parse(s.nextReviewAt ?? '') - t0.getTime()).toBe(days(1));
    s = schedule(s, 4, t0);
    expect(s.intervalDays).toBe(6);
    s = schedule(s, 4, t0);
    expect(s.intervalDays).toBe(Math.round(6 * s.easeFactor));
  });

  it('keeps ease unchanged for q=4, raises for 5, lowers for 3', () => {
    expect(nextEase(DEFAULT_EASE, 4)).toBeCloseTo(2.5);
    expect(nextEase(DEFAULT_EASE, 5)).toBeCloseTo(2.6);
    expect(nextEase(DEFAULT_EASE, 3)).toBeCloseTo(2.36);
  });

  it('never drops ease below the minimum', () => {
    let s = initialReviewState('w');
    for (let i = 0; i < 20; i++) s = schedule(s, 0, t0);
    expect(s.easeFactor).toBe(MIN_EASE);
  });

  it('resets on failure and schedules a quick retry', () => {
    let s = initialReviewState('w');
    s = schedule(s, 5, t0);
    s = schedule(s, 5, t0);
    s = schedule(s, 1, t0);
    expect(s.repetitions).toBe(0);
    expect(s.intervalDays).toBe(0);
    expect(s.lapses).toBe(1);
    expect(s.incorrectCount).toBe(1);
    expect(s.correctCount).toBe(2);
    expect(Date.parse(s.nextReviewAt ?? '') - t0.getTime()).toBe(10 * 60_000);
  });

  it('gives wrongly answered words shorter intervals than easy ones', () => {
    const hard = schedule(schedule(schedule(initialReviewState('a'), 3, t0), 3, t0), 3, t0);
    const easy = schedule(schedule(schedule(initialReviewState('b'), 5, t0), 5, t0), 5, t0);
    expect(easy.intervalDays).toBeGreaterThan(hard.intervalDays);
  });

  it('records first learned date only after a correct answer', () => {
    let s = schedule(initialReviewState('w'), 1, t0);
    expect(s.firstLearnedAt).toBeNull();
    expect(isLearned(s)).toBe(false);
    s = schedule(s, 4, t0);
    expect(s.firstLearnedAt).toBe(t0.toISOString());
    expect(isLearned(s)).toBe(true);
  });
});

describe('mastery levels and due dates', () => {
  it('maps state to mastery levels', () => {
    expect(masteryOf(undefined)).toBe('new');
    const base = initialReviewState('w');
    expect(masteryOf({ ...base, correctCount: 1, repetitions: 1, intervalDays: 1 })).toBe('learning');
    expect(masteryOf({ ...base, correctCount: 2, repetitions: 2, intervalDays: 6 })).toBe('reviewing');
    expect(masteryOf({ ...base, correctCount: 3, repetitions: 3, intervalDays: 15 })).toBe('known');
    expect(masteryOf({ ...base, correctCount: 4, repetitions: 4, intervalDays: 40 })).toBe('mastered');
  });

  it('detects due words', () => {
    const s = schedule(initialReviewState('w'), 4, t0);
    expect(isDue(s, new Date(t0.getTime() + days(0.5)))).toBe(false);
    expect(isDue(s, new Date(t0.getTime() + days(1)))).toBe(true);
    expect(isDue(initialReviewState('x'), t0)).toBe(false);
  });

  it('sorts most overdue and hardest first', () => {
    const a = { ...initialReviewState('a'), nextReviewAt: '2026-01-03T00:00:00Z', easeFactor: 2.5 };
    const b = { ...initialReviewState('b'), nextReviewAt: '2026-01-01T00:00:00Z', easeFactor: 2.5 };
    const c = { ...initialReviewState('c'), nextReviewAt: '2026-01-03T00:00:00Z', easeFactor: 1.5 };
    expect(sortForReview([a, b, c]).map((x) => x.wordId)).toEqual(['b', 'c', 'a']);
  });
});
