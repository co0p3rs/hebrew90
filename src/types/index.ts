// Core domain types for Hebrew90.

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'conjunction'
  | 'preposition'
  | 'particle'
  | 'interjection'
  | 'numeral'
  | 'phrase'
  | 'other';

/**
 * Content objects may carry English overrides in `en` (see src/i18n). Russian fields are the base;
 * when the app language is English, `en` values replace them.
 */
export interface WordForm {
  hebrew: string;
  hebrewNikud?: string;
  transcription: string;
  en?: { transcription?: string };
}

export interface WordForms {
  masculine?: WordForm;
  feminine?: WordForm;
  masculinePlural?: WordForm;
  femininePlural?: WordForm;
  plural?: WordForm;
}

export interface ExampleSentence {
  hebrew: string;
  hebrewNikud?: string;
  transcription: string;
  translation: string;
  en?: { transcription?: string; translation?: string };
}

export type WordSource = 'seed' | 'import' | 'user';

export interface VocabularyItem {
  id: string;
  hebrew: string;
  hebrewNikud?: string;
  transcription: string;
  translation: string;
  acceptedTranslations: string[];
  partOfSpeech: PartOfSpeech;
  category: string;
  forms?: WordForms;
  examples: ExampleSentence[];
  notes?: string;
  en?: {
    transcription?: string;
    translation?: string;
    acceptedTranslations?: string[];
    category?: string;
    notes?: string;
  };
  lessonIds: string[];
  favorite: boolean;
  source: WordSource;
  /** True once the user edited a seeded/imported word: re-seeding must not overwrite it. */
  userEdited?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Spaced-repetition state per word (SM-2). Stored separately from content so content updates never reset progress. */
export interface ReviewState {
  wordId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  firstLearnedAt: string | null;
}

export type MasteryLevel = 'new' | 'learning' | 'reviewing' | 'known' | 'mastered';

export interface GrammarSection {
  id: string;
  title: string;
  explanation: string;
  examples: ExampleSentence[];
  en?: { title?: string; explanation?: string };
}

export interface LessonSentence {
  id: string;
  hebrew: string;
  hebrewNikud?: string;
  transcription: string;
  translation: string;
  acceptedTranslations?: string[];
  /** Other valid Hebrew word orders for the sentence builder. */
  alternativeHebrew?: string[];
  notes?: string;
  en?: { transcription?: string; translation?: string; acceptedTranslations?: string[]; notes?: string };
}

// ---------- Authored exercises (lesson JSON) ----------

/** English overrides for authored exercises (only the learner-language fields). */
export interface AuthoredExerciseEn {
  prompt?: string;
  options?: string[];
  answer?: string;
  answers?: string[];
  situation?: string;
  translation?: string;
  transcription?: string;
  hint?: string;
  explanation?: string;
  pairs?: { hebrew: string; russian: string }[];
}

interface AuthoredBase {
  id: string;
  hint?: string;
  explanation?: string;
  en?: AuthoredExerciseEn;
}

export interface AuthoredChoice extends AuthoredBase {
  type: 'choice';
  prompt: string;
  promptLang: 'he' | 'ru';
  options: string[];
  answer: string;
  /** Language of the answer options, for correct RTL rendering. */
  optionsLang: 'he' | 'ru';
}

export interface AuthoredTranslateToHebrew extends AuthoredBase {
  type: 'translate-to-hebrew';
  prompt: string;
  answers: string[];
}

export interface AuthoredTranslateToRussian extends AuthoredBase {
  type: 'translate-to-russian';
  prompt: string;
  transcription?: string;
  answers: string[];
}

export interface AuthoredSentenceBuilder extends AuthoredBase {
  type: 'sentence-builder';
  prompt: string;
  answers: string[];
  extraTiles?: string[];
}

export interface AuthoredMissingWord extends AuthoredBase {
  type: 'missing-word';
  /** Hebrew sentence with "___" in place of the missing word. */
  sentence: string;
  translation: string;
  answer: string;
  options?: string[];
}

export interface AuthoredGenderForm extends AuthoredBase {
  type: 'gender-form';
  /** Russian situation, e.g. «Говорит женщина: "Я устала"». */
  situation: string;
  options: string[];
  answer: string;
}

export interface AuthoredListening extends AuthoredBase {
  type: 'listening';
  text: string;
  translation: string;
  mode: 'type' | 'choose-translation';
  options?: string[];
}

export interface AuthoredMatching extends AuthoredBase {
  type: 'matching';
  pairs: { hebrew: string; russian: string }[];
}

export type AuthoredExercise =
  | AuthoredChoice
  | AuthoredTranslateToHebrew
  | AuthoredTranslateToRussian
  | AuthoredSentenceBuilder
  | AuthoredMissingWord
  | AuthoredGenderForm
  | AuthoredListening
  | AuthoredMatching;

// ---------- Dialogues ----------

export type ResponseQuality = 'best' | 'good' | 'wrong';

export interface DialogueResponse {
  id: string;
  hebrew: string;
  transcription: string;
  translation: string;
  quality: ResponseQuality;
  feedback: string;
  next: string | null;
  en?: { transcription?: string; translation?: string; feedback?: string };
}

export interface DialogueNode {
  id: string;
  speaker: string;
  hebrew: string;
  transcription: string;
  translation: string;
  responses: DialogueResponse[];
  en?: { speaker?: string; transcription?: string; translation?: string };
}

export interface Dialogue {
  id: string;
  title: string;
  description: string;
  setting: string;
  startNodeId: string;
  nodes: DialogueNode[];
  /** Optional link to a lesson. */
  lessonId?: string;
  en?: { title?: string; description?: string; setting?: string };
}

// ---------- Lessons ----------

export interface Lesson {
  id: string;
  day: number;
  title: string;
  description: string;
  topic?: string;
  en?: { title?: string; description?: string; topic?: string };
  grammar: GrammarSection[];
  vocabularyIds: string[];
  sentences: LessonSentence[];
  exercises: AuthoredExercise[];
  dialogues: Dialogue[];
  schemaVersion: number;
  contentVersion: number;
  source: 'seed' | 'import';
  importedAt: string;
}

export interface LessonProgress {
  lessonId: string;
  startedAt: string;
  completedAt: string | null;
  timesCompleted: number;
  bestAccuracy: number;
  completionBonusAwarded: boolean;
}

// ---------- Exercises & sessions ----------

export type ExerciseType =
  | 'mc-he-ru'
  | 'mc-ru-he'
  | 'write-he'
  | 'write-ru'
  | 'matching'
  | 'sentence-builder'
  | 'missing-word'
  | 'listening-choose'
  | 'listening-type'
  | 'gender-form'
  | 'flashcard'
  | 'letter'
  | 'conversation';

export interface ExerciseAttempt {
  id: string;
  sessionId: string;
  at: string;
  date: string;
  exerciseType: ExerciseType;
  wordIds: string[];
  correct: boolean;
  xp: number;
  durationMs: number;
  prompt: string;
  userAnswer: string;
  expectedAnswer: string;
}

export type SessionKind =
  'lesson' | 'review' | 'practice' | 'mistakes' | 'flashcards' | 'alphabet' | 'conversation';

export interface StudySession {
  id: string;
  kind: SessionKind;
  lessonId?: string;
  startedAt: string;
  endedAt: string;
  date: string;
  total: number;
  correct: number;
  xp: number;
  bonusXp: number;
  durationSec: number;
  perfect: boolean;
}

export interface DailyActivity {
  date: string;
  xp: number;
  exercises: number;
  correct: number;
  incorrect: number;
  studySeconds: number;
  sessions: number;
}

export interface AchievementRecord {
  id: string;
  unlockedAt: string;
}

export interface LetterStat {
  letter: string;
  correct: number;
  incorrect: number;
  lastPracticedAt: string | null;
}

export type ThemePreference = 'light' | 'dark' | 'system';

export interface ExercisePreferences {
  questionsPerSession: number;
  enableListening: boolean;
  enableTyping: boolean;
  showHebrewKeyboard: boolean;
  /** Map physical key positions (any OS layout) to the Israeli Hebrew layout. */
  mapPhysicalKeyboard: boolean;
  autoPlayAudio: boolean;
}

export interface UserSettings {
  id: 'user';
  /** Interface and translation language: learn Hebrew from Russian or from English. */
  language: 'ru' | 'en';
  name: string;
  dailyGoalXp: number;
  theme: ThemePreference;
  speechRate: number;
  showTranscription: boolean;
  showNikud: boolean;
  startDate: string;
  exercise: ExercisePreferences;
  onboarded: boolean;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}
