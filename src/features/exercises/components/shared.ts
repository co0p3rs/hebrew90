import type { AnswerResult } from '../engine/types';

/** Exercise components register a function the runner calls on «Проверить». */
export type RegisterCheck = (fn: (() => AnswerResult) | null) => void;

export interface ExerciseProps<Q> {
  question: Q;
  locked: boolean;
  result: AnswerResult | null;
  registerCheck: RegisterCheck;
  /** For exercises that finish by themselves (matching). */
  onComplete: (r: AnswerResult) => void;
}

export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable;
}
