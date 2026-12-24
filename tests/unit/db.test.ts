import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, resetAllData, resetProgress, restoreBackup } from '@/db/backup';
import { Hebrew90DB, db, setDatabase } from '@/db/database';
import { applyLessonImport } from '@/db/lessons';
import { completeSession, recordAnswer } from '@/db/progress';
import { ensureSeeded } from '@/db/seed';
import { loadOverview } from '@/db/stats';
import { addWord, deleteWord, updateWord } from '@/db/vocabulary';
import { XP } from '@/services/gamification';
import { validateLessonFile } from '@/services/lessonSchema';
import { toDateKey } from '@/utils/date';

let n = 0;
beforeEach(async () => {
  setDatabase(new Hebrew90DB(`hebrew90-test-${Date.now()}-${n++}`));
  await ensureSeeded();
});
afterEach(async () => {
  await db.delete();
});

const answer = (sessionId: string, key: string, correct: boolean, wordIds: string[] = ['word-tired']) =>
  recordAnswer({
    sessionId,
    questionKey: key,
    exerciseType: 'mc-he-ru',
    wordIds,
    correct,
    xp: correct ? 10 : 0,
    durationMs: 4000,
    prompt: 'p',
    userAnswer: 'u',
    expectedAnswer: 'e',
    grades: wordIds.map((w) => ({ wordId: w, quality: correct ? 4 : 1 })),
  });

describe('seeding', () => {
  it('creates settings, lesson 1 and its vocabulary', async () => {
    expect(await db.settings.get('user')).toBeTruthy();
    const lesson = await db.lessons.get('lesson-001');
    expect(lesson?.day).toBe(1);
    expect(await db.vocabulary.count()).toBe(31);
    const tired = await db.vocabulary.get('word-tired');
    expect(tired?.forms?.feminine?.hebrew).toBe('עייפה');
  });

  it('is idempotent and never resets progress', async () => {
    await answer('s1', 'q1', true);
    await db.meta.put({ key: 'seedVersion', value: 0 }); // simulate an app update that re-seeds
    await ensureSeeded();
    await ensureSeeded();
    expect(await db.vocabulary.count()).toBe(31);
    expect((await db.reviews.get('word-tired'))?.correctCount).toBe(1);
  });

  it('keeps user edits to seeded words when re-seeding', async () => {
    await updateWord('word-coffee', { translation: 'Кофе (мой перевод)' });
    await db.meta.put({ key: 'seedVersion', value: 0 });
    await ensureSeeded();
    expect((await db.vocabulary.get('word-coffee'))?.translation).toBe('Кофе (мой перевод)');
  });
});

describe('content upgrade to the English version', () => {
  it('adds English to existing words without touching progress or user edits', async () => {
    // Simulate a device seeded before English existed.
    const words = await db.vocabulary.toArray();
    await db.vocabulary.bulkPut(words.map(({ en: _en, ...w }) => w));
    await updateWord('word-coffee', { translation: 'Кофе (мой)' });
    await answer('s1', 'q1', true);
    await db.meta.put({ key: 'seedVersion', value: 1 });
    await ensureSeeded();
    expect((await db.vocabulary.get('word-tired'))?.en?.translation).toBe('Tired');
    expect((await db.vocabulary.get('word-coffee'))?.translation).toBe('Кофе (мой)');
    expect((await db.vocabulary.get('word-coffee'))?.en?.translation).toBe('Coffee');
    expect((await db.reviews.get('word-tired'))?.correctCount).toBe(1);
    expect((await db.lessons.get('lesson-001'))?.en?.title).toBe('Greetings and Small Talk');
  });
});

describe('progress persistence', () => {
  it('records answers idempotently and updates SRS and daily activity', async () => {
    expect((await answer('s1', 'q1', true)).recorded).toBe(true);
    expect((await answer('s1', 'q1', true)).recorded).toBe(false);
    await answer('s1', 'q2', false, ['word-busy']);
    const day = await db.dailyActivity.get(toDateKey());
    expect(day).toMatchObject({ xp: 10, exercises: 2, correct: 1, incorrect: 1 });
    expect(day?.studySeconds).toBeCloseTo(8);
    expect((await db.reviews.get('word-tired'))?.repetitions).toBe(1);
    expect((await db.reviews.get('word-busy'))?.incorrectCount).toBe(1);
  });

  it('awards session and first-lesson bonuses exactly once', async () => {
    await answer('s1', 'q1', true);
    const input = {
      id: 's1',
      kind: 'lesson' as const,
      lessonId: 'lesson-001',
      startedAt: new Date().toISOString(),
      total: 1,
      correctFirstTry: 1,
      answerXp: 10,
      durationSec: 30,
    };
    const first = await completeSession(input);
    expect(first.alreadyRecorded).toBe(false);
    const expectedBonus = XP.sessionCompleteBonus + XP.perfectSessionBonus + XP.lessonFirstCompletionBonus;
    expect(first.session.bonusXp).toBe(expectedBonus);
    expect(first.unlocked.map((a) => a.id)).toEqual(
      expect.arrayContaining(['first-word', 'perfect-lesson', 'lesson-1']),
    );

    const again = await completeSession(input);
    expect(again.alreadyRecorded).toBe(true);
    expect(again.unlocked).toHaveLength(0);
    expect((await db.dailyActivity.get(toDateKey()))?.xp).toBe(10 + expectedBonus);

    // A second, separate completion of the same lesson gets no first-completion bonus.
    await answer('s2', 'q1', true);
    const second = await completeSession({ ...input, id: 's2' });
    expect(second.session.bonusXp).toBe(XP.sessionCompleteBonus + XP.perfectSessionBonus);
    const progress = await db.lessonProgress.get('lesson-001');
    expect(progress?.timesCompleted).toBe(2);
  });

  it('builds overview stats from persisted data', async () => {
    await answer('s1', 'q1', true);
    await answer('s1', 'q2', false, ['word-busy']);
    const o = await loadOverview();
    expect(o.totalXp).toBe(10);
    expect(o.wordsLearned).toBe(1);
    expect(o.accuracy).toBe(0.5);
    expect(o.currentStreak).toBe(1);
    expect(o.mastery.new).toBe(29);
  });
});

describe('vocabulary', () => {
  it('adds, edits and deletes words including their review state', async () => {
    const w = await addWord({
      hebrew: 'מים',
      transcription: 'Ма́им',
      translation: 'Вода',
      acceptedTranslations: [],
      partOfSpeech: 'noun',
      category: 'Еда и напитки',
      examples: [],
    });
    await answer('s1', 'q1', true, [w.id]);
    await deleteWord(w.id);
    expect(await db.vocabulary.get(w.id)).toBeUndefined();
    expect(await db.reviews.get(w.id)).toBeUndefined();
  });
});

describe('lesson import', () => {
  it('imports a new lesson and skips duplicates when asked', async () => {
    const res = validateLessonFile({
      schemaVersion: 1,
      lesson: {
        id: 'lesson-002',
        day: 2,
        title: 'Тест',
        vocabulary: [
          { id: 'word-water', hebrew: 'מים', transcription: 'Ма́им', translation: 'Вода' },
          {
            id: 'dup-coffee',
            hebrew: 'קפה',
            transcription: 'Кафэ́',
            translation: 'Кофе',
            acceptedTranslations: ['кофеёк'],
          },
        ],
      },
    });
    if (!res.ok) throw new Error('invalid');
    const out = await applyLessonImport(res.data, 'merge', 'replace');
    expect(out).toMatchObject({ lessonStatus: 'created', added: 1, merged: 1 });
    expect((await db.lessons.get('lesson-002'))?.vocabularyIds).toEqual(['word-water', 'word-coffee']);
    expect((await db.vocabulary.get('word-coffee'))?.acceptedTranslations).toContain('кофеёк');
    const skipped = await applyLessonImport(res.data, 'merge', 'skip');
    expect(skipped.lessonStatus).toBe('skipped');
  });
});

describe('backup and reset', () => {
  it('round-trips a full backup with replace', async () => {
    await answer('s1', 'q1', true);
    const backup = await createBackup();
    await resetAllData();
    expect(await db.reviews.count()).toBe(0);
    await restoreBackup(JSON.parse(JSON.stringify(backup)), 'replace');
    expect((await db.reviews.get('word-tired'))?.correctCount).toBe(1);
    expect(await db.vocabulary.count()).toBe(31);
  });

  it('merges a backup without double counting', async () => {
    await answer('s1', 'q1', true);
    const backup = await createBackup();
    await restoreBackup(backup, 'merge');
    expect((await db.dailyActivity.get(toDateKey()))?.xp).toBe(10);
    expect(await db.attempts.count()).toBe(1);
  });

  it('reset progress keeps vocabulary and lessons', async () => {
    await answer('s1', 'q1', true);
    await resetProgress();
    expect(await db.reviews.count()).toBe(0);
    expect(await db.dailyActivity.count()).toBe(0);
    expect(await db.vocabulary.count()).toBe(31);
    expect(await db.lessons.count()).toBe(1);
  });
});
