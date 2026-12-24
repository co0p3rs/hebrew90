import type { Lesson, VocabularyItem, WordSource } from '@/types';
import { normalizeHebrew } from '@/utils/hebrew';
import { normalizeRussian } from '@/utils/russian';
import { LESSON_SCHEMA_VERSION, type LessonFile, type LessonFileVocabulary } from './lessonSchema';

export type WordDuplicatePolicy = 'merge' | 'skip' | 'overwrite';
export type LessonDuplicatePolicy = 'replace' | 'skip';

export interface WordConflict {
  incoming: VocabularyItem;
  existing: VocabularyItem;
  reason: 'id' | 'hebrew';
  /** True when the incoming word adds nothing new. */
  identical: boolean;
}

export interface ImportPlan {
  lesson: Lesson;
  existingLesson: Lesson | undefined;
  newWords: VocabularyItem[];
  conflicts: WordConflict[];
}

export function vocabFromFile(
  v: LessonFileVocabulary,
  lessonId: string,
  source: WordSource,
  now: string,
): VocabularyItem {
  return {
    id: v.id,
    hebrew: v.hebrew.trim(),
    hebrewNikud: v.hebrewNikud,
    transcription: v.transcription,
    translation: v.translation,
    acceptedTranslations: v.acceptedTranslations,
    partOfSpeech: v.partOfSpeech,
    category: v.category,
    forms: v.forms,
    examples: v.examples,
    notes: v.notes,
    en: v.en,
    lessonIds: [lessonId],
    favorite: false,
    source,
    createdAt: now,
    updatedAt: now,
  };
}

export function lessonFromFile(file: LessonFile, source: 'seed' | 'import', now: string): Lesson {
  const l = file.lesson;
  return {
    id: l.id,
    day: l.day,
    title: l.title,
    description: l.description,
    topic: l.topic,
    en: l.en,
    grammar: l.grammar,
    vocabularyIds: l.vocabulary.map((v) => v.id),
    sentences: l.sentences,
    exercises: l.exercises,
    dialogues: l.dialogues.map((d) => ({ ...d, lessonId: l.id })),
    schemaVersion: LESSON_SCHEMA_VERSION,
    contentVersion: l.contentVersion,
    source,
    importedAt: now,
  };
}

const hebrewKey = (w: Pick<VocabularyItem, 'hebrew'>) => normalizeHebrew(w.hebrew);

function sameContent(a: VocabularyItem, b: VocabularyItem): boolean {
  const norm = (w: VocabularyItem) =>
    JSON.stringify([
      normalizeHebrew(w.hebrew),
      w.hebrewNikud ?? '',
      w.transcription,
      normalizeRussian(w.translation),
      [...w.acceptedTranslations].map(normalizeRussian).sort(),
      w.partOfSpeech,
      w.category,
      w.forms ?? null,
      w.examples.map((e) => normalizeHebrew(e.hebrew)).sort(),
      w.notes ?? '',
      w.en ?? null,
    ]);
  return norm(a) === norm(b);
}

/** Work out what an import would do, without writing anything. */
export function planImport(
  file: LessonFile,
  existingWords: VocabularyItem[],
  existingLesson: Lesson | undefined,
  source: 'seed' | 'import' = 'import',
  now: string = new Date().toISOString(),
): ImportPlan {
  const lesson = lessonFromFile(file, source, now);
  const byId = new Map(existingWords.map((w) => [w.id, w]));
  const byHebrew = new Map<string, VocabularyItem>();
  for (const w of existingWords) if (!byHebrew.has(hebrewKey(w))) byHebrew.set(hebrewKey(w), w);

  const newWords: VocabularyItem[] = [];
  const conflicts: WordConflict[] = [];
  for (const v of file.lesson.vocabulary) {
    const incoming = vocabFromFile(v, lesson.id, source, now);
    const sameId = byId.get(incoming.id);
    const sameHebrew = byHebrew.get(hebrewKey(incoming));
    if (sameId)
      conflicts.push({ incoming, existing: sameId, reason: 'id', identical: sameContent(incoming, sameId) });
    else if (sameHebrew)
      conflicts.push({
        incoming,
        existing: sameHebrew,
        reason: 'hebrew',
        identical: sameContent(incoming, sameHebrew),
      });
    else newWords.push(incoming);
  }
  return { lesson, existingLesson, newWords, conflicts };
}

function uniqueBy<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = key(i);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Merge: keep the existing word's main fields, add any new translations, examples, forms and lesson links. */
export function mergeWords(existing: VocabularyItem, incoming: VocabularyItem, now: string): VocabularyItem {
  return {
    ...existing,
    hebrewNikud: existing.hebrewNikud ?? incoming.hebrewNikud,
    acceptedTranslations: uniqueBy(
      [...existing.acceptedTranslations, ...incoming.acceptedTranslations],
      normalizeRussian,
    ),
    forms: { ...(incoming.forms ?? {}), ...(existing.forms ?? {}) },
    examples: uniqueBy([...existing.examples, ...incoming.examples], (e) => normalizeHebrew(e.hebrew)),
    notes: existing.notes ?? incoming.notes,
    en: existing.en || incoming.en ? { ...(incoming.en ?? {}), ...(existing.en ?? {}) } : undefined,
    lessonIds: [...new Set([...existing.lessonIds, ...incoming.lessonIds])],
    updatedAt: now,
  };
}

/** Overwrite: take the incoming content but keep identity, favourites and lesson links. */
export function overwriteWord(
  existing: VocabularyItem,
  incoming: VocabularyItem,
  now: string,
): VocabularyItem {
  return {
    ...incoming,
    id: existing.id,
    favorite: existing.favorite,
    createdAt: existing.createdAt,
    lessonIds: [...new Set([...existing.lessonIds, ...incoming.lessonIds])],
    userEdited: false,
    updatedAt: now,
  };
}

export interface ResolvedImport {
  lesson: Lesson;
  wordsToPut: VocabularyItem[];
  added: number;
  merged: number;
  overwritten: number;
  skipped: number;
}

/**
 * Resolve a plan into concrete writes.
 * `respectUserEdits` keeps words the user edited by hand untouched (used when re-seeding after app updates).
 */
export function resolveImport(
  plan: ImportPlan,
  policy: WordDuplicatePolicy,
  now: string = new Date().toISOString(),
  respectUserEdits = false,
): ResolvedImport {
  const idMap = new Map<string, string>();
  const wordsToPut: VocabularyItem[] = [...plan.newWords];
  let merged = 0;
  let overwritten = 0;
  let skipped = 0;

  for (const c of plan.conflicts) {
    idMap.set(c.incoming.id, c.existing.id);
    const linked: VocabularyItem = {
      ...c.existing,
      lessonIds: [...new Set([...c.existing.lessonIds, plan.lesson.id])],
    };
    const effective: WordDuplicatePolicy = respectUserEdits && c.existing.userEdited ? 'skip' : policy;
    if (effective === 'skip' || c.identical) {
      skipped++;
      // A word the user edited still receives a translation into a language it does not have yet.
      const addEn = !c.existing.en && !!c.incoming.en;
      if (linked.lessonIds.length !== c.existing.lessonIds.length || addEn)
        wordsToPut.push({ ...linked, ...(addEn ? { en: c.incoming.en } : {}), updatedAt: now });
    } else if (effective === 'merge') {
      merged++;
      wordsToPut.push(mergeWords(linked, c.incoming, now));
    } else {
      overwritten++;
      wordsToPut.push(overwriteWord(linked, c.incoming, now));
    }
  }

  const vocabularyIds = [...new Set(plan.lesson.vocabularyIds.map((id) => idMap.get(id) ?? id))];
  return {
    lesson: { ...plan.lesson, vocabularyIds },
    wordsToPut,
    added: plan.newWords.length,
    merged,
    overwritten,
    skipped,
  };
}
