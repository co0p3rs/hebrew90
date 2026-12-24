import Dexie, { type Table } from 'dexie';
import type {
  AchievementRecord,
  DailyActivity,
  ExerciseAttempt,
  Lesson,
  LessonProgress,
  LetterStat,
  MetaEntry,
  ReviewState,
  StudySession,
  UserSettings,
  VocabularyItem,
} from '@/types';

export const DB_NAME = (import.meta.env.VITE_DB_NAME as string | undefined) ?? 'hebrew90';

export class Hebrew90DB extends Dexie {
  settings!: Table<UserSettings, string>;
  vocabulary!: Table<VocabularyItem, string>;
  reviews!: Table<ReviewState, string>;
  lessons!: Table<Lesson, string>;
  lessonProgress!: Table<LessonProgress, string>;
  attempts!: Table<ExerciseAttempt, string>;
  sessions!: Table<StudySession, string>;
  dailyActivity!: Table<DailyActivity, string>;
  achievements!: Table<AchievementRecord, string>;
  letterStats!: Table<LetterStat, string>;
  meta!: Table<MetaEntry, string>;

  constructor(name: string = DB_NAME) {
    super(name);
    // Schema history. Never edit an existing version: add a new one with an upgrade() function.
    this.version(1).stores({
      settings: 'id',
      vocabulary: 'id, hebrew, category, partOfSpeech, favorite, *lessonIds, source, updatedAt',
      reviews: 'wordId, nextReviewAt, lastReviewedAt',
      lessons: 'id, day',
      lessonProgress: 'lessonId, completedAt',
      attempts: 'id, sessionId, date, exerciseType, correct, *wordIds',
      sessions: 'id, kind, date, lessonId, endedAt',
      dailyActivity: 'date',
      achievements: 'id',
      letterStats: 'letter',
      meta: 'key',
    });
  }
}

export let db = new Hebrew90DB();

/** Used by tests to point the app at an isolated database. */
export function setDatabase(instance: Hebrew90DB): void {
  db = instance;
}

export const ALL_TABLES = [
  'settings',
  'vocabulary',
  'reviews',
  'lessons',
  'lessonProgress',
  'attempts',
  'sessions',
  'dailyActivity',
  'achievements',
  'letterStats',
  'meta',
] as const;

export type TableName = (typeof ALL_TABLES)[number];
