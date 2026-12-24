import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import lesson001 from '@/data/lesson-001.json';
import { parseLessonJson, validateLessonFile } from '@/services/lessonSchema';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
type AnyLesson = {
  schemaVersion: number;
  lesson: Record<string, unknown> & {
    vocabulary: Record<string, unknown>[];
    exercises: Record<string, unknown>[];
    dialogues: { nodes: { responses: { next: string | null }[] }[] }[];
  };
};

describe('lesson schema', () => {
  it('accepts the built-in lesson 1', () => {
    const res = validateLessonFile(lesson001);
    if (!res.ok) throw new Error(JSON.stringify(res.issues));
    expect(res.data.lesson.vocabulary).toHaveLength(31);
    expect(res.data.lesson.sentences).toHaveLength(8);
  });

  it('accepts the downloadable template', () => {
    const raw = readFileSync(resolve(process.cwd(), 'public/examples/lesson-template.json'), 'utf8');
    const res = parseLessonJson(raw);
    if (!res.ok) throw new Error(JSON.stringify(res.issues));
    expect(res.data.lesson.exercises.map((e) => e.type)).toEqual(
      expect.arrayContaining([
        'choice',
        'translate-to-hebrew',
        'translate-to-russian',
        'sentence-builder',
        'missing-word',
        'gender-form',
        'listening',
        'matching',
      ]),
    );
  });

  it('keeps the public example identical to the seed lesson', () => {
    const raw = readFileSync(resolve(process.cwd(), 'public/examples/lesson-001.json'), 'utf8');
    expect(JSON.parse(raw)).toEqual(lesson001);
  });

  it('reports invalid JSON', () => {
    const res = parseLessonJson('{ "schemaVersion": 1, ');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues[0]?.message).toMatch(/некорректный JSON/);
  });

  it('requires schemaVersion and rejects unknown versions', () => {
    const noVersion = clone(lesson001) as Partial<AnyLesson>;
    delete noVersion.schemaVersion;
    expect(validateLessonFile(noVersion).ok).toBe(false);
    const v2 = { ...clone(lesson001), schemaVersion: 2 };
    const res = validateLessonFile(v2);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues[0]?.path).toBe('schemaVersion');
  });

  it('reports field paths for missing or invalid data', () => {
    const bad = clone(lesson001) as unknown as AnyLesson;
    delete bad.lesson.vocabulary[0]?.hebrew;
    (bad.lesson.vocabulary[1] as Record<string, unknown>).hebrew = 'not hebrew';
    bad.lesson.day = 120;
    const res = validateLessonFile(bad);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    const paths = res.issues.map((i) => i.path);
    expect(paths).toContain('lesson.vocabulary[0].hebrew');
    expect(paths).toContain('lesson.vocabulary[1].hebrew');
    expect(paths).toContain('lesson.day');
  });

  it('detects duplicate ids inside a lesson', () => {
    const bad = clone(lesson001) as unknown as AnyLesson;
    (bad.lesson.vocabulary[1] as Record<string, unknown>).id = bad.lesson.vocabulary[0]?.id;
    const res = validateLessonFile(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues.some((i) => i.message.includes('повторяющийся id'))).toBe(true);
  });

  it('checks that answers are among options', () => {
    const bad = clone(lesson001) as unknown as AnyLesson;
    const choice = bad.lesson.exercises.find((e) => e.type === 'choice') as Record<string, unknown>;
    choice.answer = 'Нет такого';
    expect(validateLessonFile(bad).ok).toBe(false);
  });

  it('rejects unknown exercise types and broken dialogue links', () => {
    const bad = clone(lesson001) as unknown as AnyLesson;
    bad.lesson.exercises.push({ id: 'x', type: 'telepathy' });
    const res1 = validateLessonFile(bad);
    expect(res1.ok).toBe(false);
    const bad2 = clone(lesson001) as unknown as AnyLesson;
    const resp = bad2.lesson.dialogues[0]?.nodes[0]?.responses[0];
    if (resp) resp.next = 'missing-node';
    const res2 = validateLessonFile(bad2);
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.issues.some((i) => i.message.includes('missing-node'))).toBe(true);
  });

  it('rejects an empty lesson', () => {
    const res = validateLessonFile({ schemaVersion: 1, lesson: { id: 'empty', day: 5, title: 'Пусто' } });
    expect(res.ok).toBe(false);
  });
});
