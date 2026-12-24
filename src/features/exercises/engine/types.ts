import type { ExerciseType } from '@/types';

export type Lang = 'he' | 'ru';

interface QuestionBase {
  id: string;
  type: ExerciseType;
  wordIds: string[];
  hint?: string;
  explanation?: string;
  /** Hebrew text that can be pronounced for this question. */
  audio?: string;
  /** Present on re-asked mistakes: no SRS update, reduced XP. */
  isRetry?: boolean;
  /** Authored exercise id, if any. */
  sourceId?: string;
  /** Alphabet questions: the letter being practised (updates letter statistics). */
  letter?: string;
}

export interface ChoiceQuestion extends QuestionBase {
  kind: 'choice';
  title: string;
  prompt: string;
  promptLang: Lang;
  promptSub?: string;
  /** Listening questions hide the prompt text until answered. */
  hidePrompt?: boolean;
  options: string[];
  optionsLang: Lang;
  answer: string;
  /** Render prompt/options in the bundled Hebrew cursive font. */
  promptCursive?: boolean;
  optionsCursive?: boolean;
}

export interface TypeQuestion extends QuestionBase {
  kind: 'type';
  title: string;
  prompt: string;
  promptLang: Lang;
  promptSub?: string;
  hidePrompt?: boolean;
  answerLang: Lang;
  accepted: string[];
  /** Shown as the canonical answer in feedback. */
  displayAnswer: string;
}

export interface MatchingQuestion extends QuestionBase {
  kind: 'matching';
  title: string;
  pairs: { id: string; hebrew: string; russian: string; wordId?: string }[];
}

export interface BuilderQuestion extends QuestionBase {
  kind: 'builder';
  title: string;
  prompt: string;
  tiles: string[];
  accepted: string[];
  displayAnswer: string;
}

export type Question = ChoiceQuestion | TypeQuestion | MatchingQuestion | BuilderQuestion;

export interface AnswerResult {
  correct: boolean;
  userAnswer: string;
  expected: string;
  note?: string;
  usedHint: boolean;
  /** For matching: number of wrong pairings made. */
  mistakes?: number;
  /** For matching: ids of pairs involved in wrong attempts. */
  wrongIds?: string[];
}
