import type { LessonFile } from '@/services/lessonSchema';
import {
  planImport,
  resolveImport,
  type ImportPlan,
  type LessonDuplicatePolicy,
  type ResolvedImport,
  type WordDuplicatePolicy,
} from '@/services/lessonImport';
import { db } from './database';

export async function buildImportPlan(
  file: LessonFile,
  source: 'seed' | 'import' = 'import',
): Promise<ImportPlan> {
  const [words, existingLesson] = await Promise.all([
    db.vocabulary.toArray(),
    db.lessons.get(file.lesson.id),
  ]);
  return planImport(file, words, existingLesson, source);
}

export interface ImportOutcome extends Omit<ResolvedImport, 'wordsToPut' | 'lesson'> {
  lessonId: string;
  lessonStatus: 'created' | 'replaced' | 'skipped';
}

/** Apply a lesson import atomically. Progress (reviews, lesson progress) is never touched. */
export async function applyLessonImport(
  file: LessonFile,
  wordPolicy: WordDuplicatePolicy,
  lessonPolicy: LessonDuplicatePolicy,
  options: { source?: 'seed' | 'import'; respectUserEdits?: boolean } = {},
): Promise<ImportOutcome> {
  const source = options.source ?? 'import';
  return db.transaction('rw', db.vocabulary, db.lessons, async () => {
    const plan = await buildImportPlan(file, source);
    if (plan.existingLesson && lessonPolicy === 'skip') {
      return {
        lessonId: plan.lesson.id,
        lessonStatus: 'skipped',
        added: 0,
        merged: 0,
        overwritten: 0,
        skipped: plan.conflicts.length + plan.newWords.length,
      };
    }
    const now = new Date().toISOString();
    const resolved = resolveImport(plan, wordPolicy, now, options.respectUserEdits ?? false);
    if (resolved.wordsToPut.length) await db.vocabulary.bulkPut(resolved.wordsToPut);
    await db.lessons.put(resolved.lesson);
    const { wordsToPut: _w, lesson: _l, ...counts } = resolved;
    return {
      ...counts,
      lessonId: plan.lesson.id,
      lessonStatus: plan.existingLesson ? 'replaced' : 'created',
    };
  });
}

export async function deleteLesson(lessonId: string): Promise<void> {
  await db.transaction('rw', db.lessons, db.vocabulary, db.lessonProgress, async () => {
    await db.lessons.delete(lessonId);
    await db.lessonProgress.delete(lessonId);
    // Words stay in the dictionary (with their review progress); only the lesson link is removed.
    const words = await db.vocabulary.where('lessonIds').equals(lessonId).toArray();
    await db.vocabulary.bulkPut(
      words.map((w) => ({ ...w, lessonIds: w.lessonIds.filter((id) => id !== lessonId) })),
    );
  });
}
