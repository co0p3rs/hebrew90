/**
 * Spaced repetition — SM-2 (Wozniak, 1990) with small, documented simplifications:
 *
 * quality q ∈ 0..5:
 *   - q < 3 (failed): repetitions = 0, interval = 0 (the word is due again in 10 minutes),
 *     lapses += 1.
 *   - q ≥ 3 (passed): repetitions += 1; interval = 1 day (1st), 6 days (2nd), then
 *     round(previousInterval × easeFactor).
 *   - ease factor update is the original SM-2 formula, applied after every answer:
 *     EF' = EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02)), never below 1.3.
 *
 * Mapping from the app to q:
 *   flashcards: «Не знаю» = 1, «Сложно» = 3, «Знаю» = 4, «Легко» = 5
 *   exercises:  wrong = 1, correct with hint = 3, correct recognition = 4, correct production (typed) = 5
 */
import { tr } from '@/i18n';
import type { MasteryLevel, ReviewState } from '@/types';

export const DEFAULT_EASE = 2.5;
export const MIN_EASE = 1.3;
export const FAIL_RETRY_MINUTES = 10;

export type Quality = 0 | 1 | 2 | 3 | 4 | 5;

export function initialReviewState(wordId: string): ReviewState {
  return {
    wordId,
    easeFactor: DEFAULT_EASE,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    correctCount: 0,
    incorrectCount: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
    firstLearnedAt: null,
  };
}

export function nextEase(ease: number, q: Quality): number {
  const updated = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  return Math.max(MIN_EASE, Math.round(updated * 1000) / 1000);
}

export function schedule(state: ReviewState, q: Quality, now: Date = new Date()): ReviewState {
  const passed = q >= 3;
  const easeFactor = nextEase(state.easeFactor, q);
  let repetitions: number;
  let intervalDays: number;
  let next: Date;

  if (!passed) {
    repetitions = 0;
    intervalDays = 0;
    next = new Date(now.getTime() + FAIL_RETRY_MINUTES * 60_000);
  } else {
    repetitions = state.repetitions + 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 6;
    else intervalDays = Math.max(1, Math.round(Math.max(state.intervalDays, 1) * easeFactor));
    next = new Date(now.getTime() + intervalDays * 86_400_000);
  }

  return {
    ...state,
    easeFactor,
    repetitions,
    intervalDays,
    lapses: passed ? state.lapses : state.lapses + (state.repetitions > 0 ? 1 : 0),
    correctCount: state.correctCount + (passed ? 1 : 0),
    incorrectCount: state.incorrectCount + (passed ? 0 : 1),
    lastReviewedAt: now.toISOString(),
    nextReviewAt: next.toISOString(),
    firstLearnedAt: state.firstLearnedAt ?? (passed ? now.toISOString() : null),
  };
}

export function isDue(state: ReviewState | undefined, now: Date = new Date()): boolean {
  if (!state?.nextReviewAt) return false;
  return new Date(state.nextReviewAt).getTime() <= now.getTime();
}

export function masteryOf(state: ReviewState | undefined): MasteryLevel {
  if (!state || (state.correctCount === 0 && state.incorrectCount === 0)) return 'new';
  if (state.repetitions <= 1) return 'learning';
  if (state.intervalDays < 7) return 'reviewing';
  if (state.intervalDays < 21) return 'known';
  return 'mastered';
}

/** A word counts as "learned" once it has been answered correctly at least once and is not in a failed state. */
export function isLearned(state: ReviewState | undefined): boolean {
  return !!state && state.firstLearnedAt !== null && state.repetitions >= 1;
}

export function masteryLabel(m: MasteryLevel): string {
  const labels: Record<MasteryLevel, [string, string]> = {
    new: ['Новое', 'New'],
    learning: ['Изучаю', 'Learning'],
    reviewing: ['Повторяю', 'Reviewing'],
    known: ['Знаю', 'Known'],
    mastered: ['Освоено', 'Mastered'],
  };
  return tr(...labels[m]);
}

export const MASTERY_ORDER: MasteryLevel[] = ['new', 'learning', 'reviewing', 'known', 'mastered'];

/** Order due words: overdue first (oldest due first), then lowest ease (hardest) first. */
export function sortForReview(states: ReviewState[]): ReviewState[] {
  return [...states].sort((a, b) => {
    const da = a.nextReviewAt ? Date.parse(a.nextReviewAt) : 0;
    const db = b.nextReviewAt ? Date.parse(b.nextReviewAt) : 0;
    if (da !== db) return da - db;
    return a.easeFactor - b.easeFactor;
  });
}
