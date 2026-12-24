import { describe, expect, it } from 'vitest';
import { mergeRows, parseBackup } from '@/services/backup';

const emptyData = {
  settings: [],
  vocabulary: [],
  reviews: [],
  lessons: [],
  lessonProgress: [],
  attempts: [],
  sessions: [],
  dailyActivity: [],
  achievements: [],
  letterStats: [],
  meta: [],
};

describe('backup validation', () => {
  it('accepts a valid backup', () => {
    const res = parseBackup(
      JSON.stringify({ format: 'hebrew90-backup', version: 1, exportedAt: '2026-01-01', data: emptyData }),
    );
    expect(res.ok).toBe(true);
  });

  it('rejects other files', () => {
    expect(parseBackup('not json').ok).toBe(false);
    const wrongFormat = parseBackup(
      JSON.stringify({ format: 'other', version: 1, exportedAt: 'x', data: emptyData }),
    );
    expect(wrongFormat.ok).toBe(false);
    if (!wrongFormat.ok) expect(wrongFormat.errors.join()).toMatch(/не файл резервной копии/);
  });

  it('rejects newer versions and records without keys', () => {
    expect(
      parseBackup(
        JSON.stringify({ format: 'hebrew90-backup', version: 99, exportedAt: 'x', data: emptyData }),
      ).ok,
    ).toBe(false);
    const res = parseBackup(
      JSON.stringify({
        format: 'hebrew90-backup',
        version: 1,
        exportedAt: 'x',
        data: { ...emptyData, vocabulary: [{ hebrew: 'א' }] },
      }),
    );
    expect(res.ok).toBe(false);
  });

  it('rejects missing tables', () => {
    const { reviews: _r, ...rest } = emptyData;
    expect(
      parseBackup(JSON.stringify({ format: 'hebrew90-backup', version: 1, exportedAt: 'x', data: rest })).ok,
    ).toBe(false);
  });
});

describe('backup merge rules', () => {
  it('keeps the most recently reviewed state', () => {
    const local = [{ wordId: 'a', lastReviewedAt: '2026-01-02T00:00:00Z', repetitions: 2 }];
    const incoming = [
      { wordId: 'a', lastReviewedAt: '2026-01-05T00:00:00Z', repetitions: 3 },
      { wordId: 'b', lastReviewedAt: null },
    ];
    const merged = mergeRows('reviews', local, incoming);
    expect(merged.find((r) => r.wordId === 'a')?.repetitions).toBe(3);
    expect(merged).toHaveLength(2);
  });

  it('does not double count daily XP', () => {
    const merged = mergeRows(
      'dailyActivity',
      [{ date: '2026-01-01', xp: 50 }],
      [{ date: '2026-01-01', xp: 30 }],
    );
    expect(merged).toEqual([{ date: '2026-01-01', xp: 50 }]);
  });

  it('keeps local vocabulary and settings', () => {
    expect(
      mergeRows('vocabulary', [{ id: 'w', translation: 'local' }], [{ id: 'w', translation: 'backup' }])[0]
        ?.translation,
    ).toBe('local');
    expect(mergeRows('settings', [{ id: 'user', name: 'A' }], [{ id: 'user', name: 'B' }])[0]?.name).toBe(
      'A',
    );
  });

  it('keeps the earliest achievement date and best lesson result', () => {
    expect(
      mergeRows(
        'achievements',
        [{ id: 'x', unlockedAt: '2026-02-01' }],
        [{ id: 'x', unlockedAt: '2026-01-01' }],
      )[0]?.unlockedAt,
    ).toBe('2026-01-01');
    const lp = mergeRows(
      'lessonProgress',
      [{ lessonId: 'l', bestAccuracy: 0.5, timesCompleted: 1, completedAt: null }],
      [{ lessonId: 'l', bestAccuracy: 0.9, timesCompleted: 3, completedAt: '2026-01-01' }],
    )[0];
    expect(lp?.bestAccuracy).toBe(0.9);
    expect(lp?.timesCompleted).toBe(3);
    expect(lp?.completedAt).toBe('2026-01-01');
  });
});
