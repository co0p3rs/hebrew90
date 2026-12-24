import { formatPath, localizeMessage, vocabularySchema } from '@/services/lessonSchema';
import { tr } from '@/i18n';
import { mergeWords, overwriteWord, vocabFromFile, type WordDuplicatePolicy } from '@/services/lessonImport';
import type { VocabularyItem } from '@/types';
import { normalizeHebrew } from '@/utils/hebrew';
import { uid } from '@/utils/random';
import { db } from './database';

export type NewWordInput = Omit<
  VocabularyItem,
  'id' | 'createdAt' | 'updatedAt' | 'source' | 'favorite' | 'lessonIds'
> & {
  favorite?: boolean;
};

export async function findByHebrew(hebrew: string, exceptId?: string): Promise<VocabularyItem | undefined> {
  const key = normalizeHebrew(hebrew);
  const all = await db.vocabulary.toArray();
  return all.find((w) => w.id !== exceptId && normalizeHebrew(w.hebrew) === key);
}

export async function addWord(input: NewWordInput): Promise<VocabularyItem> {
  const now = new Date().toISOString();
  const word: VocabularyItem = {
    ...input,
    id: uid('user-word'),
    favorite: input.favorite ?? false,
    lessonIds: [],
    source: 'user',
    createdAt: now,
    updatedAt: now,
  };
  await db.vocabulary.add(word);
  return word;
}

export async function updateWord(
  id: string,
  patch: Partial<Omit<VocabularyItem, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.transaction('rw', db.vocabulary, async () => {
    const w = await db.vocabulary.get(id);
    if (!w) throw new Error(tr('Слово не найдено', 'Word not found'));
    await db.vocabulary.put({
      ...w,
      ...patch,
      id,
      userEdited: w.source !== 'user' ? true : w.userEdited,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function toggleFavorite(id: string): Promise<void> {
  await db.transaction('rw', db.vocabulary, async () => {
    const w = await db.vocabulary.get(id);
    if (w) await db.vocabulary.put({ ...w, favorite: !w.favorite });
  });
}

export async function deleteWord(id: string): Promise<void> {
  await db.transaction('rw', db.vocabulary, db.reviews, db.lessons, async () => {
    await db.vocabulary.delete(id);
    await db.reviews.delete(id);
    const lessons = await db.lessons.toArray();
    const touched = lessons.filter((l) => l.vocabularyIds.includes(id));
    await db.lessons.bulkPut(
      touched.map((l) => ({ ...l, vocabularyIds: l.vocabularyIds.filter((v) => v !== id) })),
    );
  });
}

export interface VocabularyExport {
  format: 'hebrew90-vocabulary';
  version: 1;
  exportedAt: string;
  words: VocabularyItem[];
}

export async function exportVocabulary(ids?: string[]): Promise<VocabularyExport> {
  const words = ids
    ? (await db.vocabulary.bulkGet(ids)).filter((w): w is VocabularyItem => !!w)
    : await db.vocabulary.toArray();
  return { format: 'hebrew90-vocabulary', version: 1, exportedAt: new Date().toISOString(), words };
}

export interface VocabImportPreview {
  words: VocabularyItem[];
  errors: string[];
}

/** Accepts a Hebrew90 vocabulary export or a plain array of lesson-format vocabulary items. */
export function parseVocabularyImport(raw: string): VocabImportPreview {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    return {
      words: [],
      errors: [tr(`Некорректный JSON: ${(e as Error).message}`, `Invalid JSON: ${(e as Error).message}`)],
    };
  }
  const list: unknown[] = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as { words?: unknown }).words)
      ? (json as { words: unknown[] }).words
      : [];
  if (!list.length)
    return {
      words: [],
      errors: [
        tr(
          'Ожидался массив слов или файл экспорта словаря Hebrew90 (поле words).',
          'Expected an array of words or a Hebrew90 vocabulary export file (the words field).',
        ),
      ],
    };
  const now = new Date().toISOString();
  const words: VocabularyItem[] = [];
  const errors: string[] = [];
  list.forEach((item, i) => {
    const res = vocabularySchema.safeParse(item);
    if (!res.success) {
      errors.push(
        ...res.error.issues.map(
          (iss) => `words[${i}].${formatPath(iss.path)}: ${localizeMessage(iss.message)}`,
        ),
      );
      return;
    }
    const w = vocabFromFile(res.data, '', 'import', now);
    const src = item as Partial<VocabularyItem>;
    words.push({
      ...w,
      lessonIds: Array.isArray(src.lessonIds) ? src.lessonIds.filter((x) => typeof x === 'string') : [],
      favorite: src.favorite === true,
    });
  });
  return { words, errors };
}

export async function importWords(
  words: VocabularyItem[],
  policy: WordDuplicatePolicy,
): Promise<{ added: number; merged: number; skipped: number; overwritten: number }> {
  return db.transaction('rw', db.vocabulary, async () => {
    const existing = await db.vocabulary.toArray();
    const byId = new Map(existing.map((w) => [w.id, w]));
    const byHe = new Map(existing.map((w) => [normalizeHebrew(w.hebrew), w]));
    const now = new Date().toISOString();
    const out: VocabularyItem[] = [];
    const counts = { added: 0, merged: 0, skipped: 0, overwritten: 0 };
    for (const w of words) {
      const dup = byId.get(w.id) ?? byHe.get(normalizeHebrew(w.hebrew));
      if (!dup) {
        counts.added++;
        out.push(w);
        byId.set(w.id, w);
        byHe.set(normalizeHebrew(w.hebrew), w);
      } else if (policy === 'skip') counts.skipped++;
      else if (policy === 'merge') {
        counts.merged++;
        out.push(mergeWords(dup, w, now));
      } else {
        counts.overwritten++;
        out.push(overwriteWord(dup, w, now));
      }
    }
    if (out.length) await db.vocabulary.bulkPut(out);
    return counts;
  });
}
