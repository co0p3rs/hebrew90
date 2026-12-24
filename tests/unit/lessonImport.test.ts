import { describe, expect, it } from 'vitest';
import { mergeWords, planImport, resolveImport } from '@/services/lessonImport';
import { validateLessonFile, type LessonFile } from '@/services/lessonSchema';
import type { VocabularyItem } from '@/types';

function lessonFile(
  words: { id: string; hebrew: string; translation: string; accepted?: string[] }[],
  id = 'lesson-x',
): LessonFile {
  const res = validateLessonFile({
    schemaVersion: 1,
    lesson: {
      id,
      day: 2,
      title: 'Тест',
      vocabulary: words.map((w) => ({
        id: w.id,
        hebrew: w.hebrew,
        transcription: 'тр',
        translation: w.translation,
        acceptedTranslations: w.accepted ?? [],
      })),
    },
  });
  if (!res.ok) throw new Error(JSON.stringify(res.issues));
  return res.data;
}

const now = '2026-01-01T00:00:00.000Z';
function word(
  p: Partial<VocabularyItem> & Pick<VocabularyItem, 'id' | 'hebrew' | 'translation'>,
): VocabularyItem {
  return {
    transcription: 'тр',
    acceptedTranslations: [],
    partOfSpeech: 'other',
    category: 'Общее',
    examples: [],
    lessonIds: ['lesson-001'],
    favorite: false,
    source: 'seed',
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}

describe('lesson import planning', () => {
  const existing = [
    word({ id: 'word-coffee', hebrew: 'קפה', translation: 'Кофе', favorite: true }),
    word({ id: 'word-tea', hebrew: 'תה', translation: 'Чай' }),
  ];

  it('separates new words from duplicates by id and by Hebrew text', () => {
    const plan = planImport(
      lessonFile([
        { id: 'word-coffee', hebrew: 'קפה', translation: 'Кофе', accepted: ['кофеёк'] },
        { id: 'tea-2', hebrew: 'תֵּה', translation: 'Чай' },
        { id: 'word-milk', hebrew: 'חלב', translation: 'Молоко' },
      ]),
      existing,
      undefined,
    );
    expect(plan.newWords.map((w) => w.id)).toEqual(['word-milk']);
    expect(plan.conflicts.map((c) => [c.incoming.id, c.reason])).toEqual([
      ['word-coffee', 'id'],
      ['tea-2', 'hebrew'],
    ]);
  });

  it('marks identical words', () => {
    const plan = planImport(lessonFile([{ id: 'x', hebrew: 'תה', translation: 'Чай' }]), existing, undefined);
    expect(plan.conflicts[0]?.identical).toBe(true);
  });

  it('merge keeps existing data and adds new translations; lesson references the existing id', () => {
    const plan = planImport(
      lessonFile([{ id: 'tea-2', hebrew: 'תה', translation: 'Чаёк', accepted: ['чаёк'] }]),
      existing,
      undefined,
    );
    const r = resolveImport(plan, 'merge', now);
    expect(r.merged).toBe(1);
    const tea = r.wordsToPut.find((w) => w.id === 'word-tea');
    expect(tea?.translation).toBe('Чай');
    expect(tea?.acceptedTranslations).toContain('чаёк');
    expect(tea?.lessonIds).toEqual(['lesson-001', 'lesson-x']);
    expect(r.lesson.vocabularyIds).toEqual(['word-tea']);
  });

  it('skip only links the lesson', () => {
    const plan = planImport(
      lessonFile([{ id: 'word-coffee', hebrew: 'קפה', translation: 'Кофе!!', accepted: ['новый'] }]),
      existing,
      undefined,
    );
    const r = resolveImport(plan, 'skip', now);
    expect(r.skipped).toBe(1);
    expect(r.wordsToPut[0]?.acceptedTranslations).toEqual([]);
    expect(r.wordsToPut[0]?.lessonIds).toContain('lesson-x');
  });

  it('overwrite replaces content but keeps favourite and creation date', () => {
    const plan = planImport(
      lessonFile([{ id: 'word-coffee', hebrew: 'קפה', translation: 'Кофе (напиток)' }]),
      existing,
      undefined,
    );
    const r = resolveImport(plan, 'overwrite', '2026-02-01T00:00:00.000Z');
    const c = r.wordsToPut[0];
    expect(c?.translation).toBe('Кофе (напиток)');
    expect(c?.favorite).toBe(true);
    expect(c?.createdAt).toBe(now);
  });

  it('respects user edits when re-seeding', () => {
    const edited = [word({ id: 'word-coffee', hebrew: 'קפה', translation: 'Мой кофе', userEdited: true })];
    const plan = planImport(
      lessonFile([{ id: 'word-coffee', hebrew: 'קפה', translation: 'Кофе' }], 'lesson-001'),
      edited,
      undefined,
      'seed',
    );
    const r = resolveImport(plan, 'overwrite', now, true);
    expect(r.overwritten).toBe(0);
    expect(r.wordsToPut).toHaveLength(0);
  });

  it('mergeWords deduplicates translations and examples', () => {
    const a = word({
      id: 'a',
      hebrew: 'גם',
      translation: 'Тоже',
      acceptedTranslations: ['тоже'],
      examples: [{ hebrew: 'גם אני', transcription: 'x', translation: 'y' }],
    });
    const b = word({
      id: 'b',
      hebrew: 'גם',
      translation: 'Тоже',
      acceptedTranslations: ['Тоже', 'также'],
      examples: [{ hebrew: 'גַּם אֲנִי', transcription: 'x', translation: 'y' }],
      lessonIds: ['l2'],
    });
    const m = mergeWords(a, b, now);
    expect(m.acceptedTranslations).toEqual(['тоже', 'также']);
    expect(m.examples).toHaveLength(1);
    expect(m.lessonIds).toEqual(['lesson-001', 'l2']);
  });
});
