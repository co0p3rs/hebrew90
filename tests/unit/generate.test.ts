import { describe, expect, it } from 'vitest';
import lesson001 from '@/data/lesson-001.json';
import { BUILT_IN_DIALOGUES } from '@/data/conversations';
import { LETTERS } from '@/data/alphabet';
import { buildLetterQuiz } from '@/features/alphabet/quiz';
import {
  buildLessonSession,
  buildWordSession,
  fromAuthored,
  genderQuestion,
  matchingQuestion,
  mcHebrewToRussian,
  pickDistractors,
} from '@/features/exercises/engine/generate';
import { lessonFromFile, vocabFromFile } from '@/services/lessonImport';
import { dialogueSchema, validateLessonFile } from '@/services/lessonSchema';
import { normalizeRussian } from '@/utils/russian';
import { seededRng } from '@/utils/random';

const parsed = validateLessonFile(lesson001);
if (!parsed.ok) throw new Error('lesson invalid');
const now = new Date().toISOString();
const words = parsed.data.lesson.vocabulary.map((v) => vocabFromFile(v, 'lesson-001', 'seed', now));
const lesson = lessonFromFile(parsed.data, 'seed', now);
const opts = { rng: seededRng(42), listeningAvailable: false, typingEnabled: true };

describe('question generation', () => {
  it('picks distractors with different meanings', () => {
    const ata = words.find((w) => w.id === 'word-ata');
    if (!ata) throw new Error();
    const d = pickDistractors(ata, words, 3, seededRng(1));
    expect(d.map((w) => w.id)).not.toContain('word-at'); // both translate as «ты»
    expect(new Set(d.map((w) => normalizeRussian(w.translation))).size).toBe(3);
  });

  it('multiple choice always contains the answer among 4 unique options', () => {
    for (let seed = 0; seed < 30; seed++) {
      const w = words[seed % words.length];
      if (!w) continue;
      const q = mcHebrewToRussian(w, words, seededRng(seed));
      expect(q?.options).toHaveLength(4);
      expect(q?.options).toContain(q?.answer);
      expect(new Set(q?.options).size).toBe(4);
    }
  });

  it('gender questions use real forms', () => {
    const busy = words.find((w) => w.id === 'word-busy');
    const want = words.find((w) => w.id === 'word-want');
    if (!busy || !want) throw new Error();
    const q = genderQuestion(busy, seededRng(3));
    expect(q?.options.sort()).toEqual(['עסוק', 'עסוקה'].sort());
    const same = genderQuestion(want, seededRng(3));
    expect(same?.options.sort()).toEqual(['Роца́', 'Роцэ́'].sort());
  });

  it('matching rounds have unique pairs', () => {
    const q = matchingQuestion(words, seededRng(5));
    expect(q?.pairs.length).toBe(5);
    expect(new Set(q?.pairs.map((p) => p.russian)).size).toBe(5);
  });

  it('converts every authored exercise of lesson 1', () => {
    const qs = lesson.exercises.map((e) => fromAuthored(e, { ...opts, listeningAvailable: true }));
    expect(qs.every(Boolean)).toBe(true);
    for (const q of qs) if (q?.kind === 'choice') expect(q.options).toContain(q.answer);
  });

  it('omits listening exercises when no Hebrew voice is available', () => {
    const listening = lesson.exercises.filter((e) => e.type === 'listening');
    expect(listening.map((e) => fromAuthored(e, opts))).toEqual([null, null]);
    const qs = buildWordSession(words, new Map(), words, opts);
    expect(qs.some((q) => q.type.startsWith('listening'))).toBe(false);
  });

  it('builds a varied lesson session without the same word twice in a row', () => {
    const qs = buildLessonSession(
      {
        words,
        reviews: new Map(),
        allWords: words,
        sentences: lesson.sentences,
        authored: lesson.exercises,
        count: 14,
      },
      opts,
    );
    expect(qs.length).toBeGreaterThanOrEqual(14);
    expect(new Set(qs.map((q) => q.kind)).size).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < qs.length; i++) {
      const a = qs[i - 1]?.wordIds[0];
      const b = qs[i]?.wordIds[0];
      if (a && b) expect(a).not.toBe(b);
    }
  });

  it('only uses typing exercises when enabled', () => {
    const qs = buildWordSession(words, new Map(), words, { ...opts, typingEnabled: false });
    expect(qs.some((q) => q.kind === 'type')).toBe(false);
  });
});

describe('built-in content', () => {
  it('all built-in dialogues are valid and reachable', () => {
    for (const d of BUILT_IN_DIALOGUES) {
      const res = dialogueSchema.safeParse(d);
      if (!res.success) throw new Error(`${d.id}: ${res.error.message}`);
      for (const node of d.nodes) expect(node.responses.some((r) => r.quality !== 'wrong')).toBe(true);
    }
  });

  it('has 22 letters and 5 final forms', () => {
    expect(LETTERS.filter((l) => !l.isFinal)).toHaveLength(22);
    expect(LETTERS.filter((l) => l.isFinal).map((l) => l.letter)).toEqual(['ך', 'ם', 'ן', 'ף', 'ץ']);
  });

  it('letter quizzes include the right answer', () => {
    const qs = buildLetterQuiz(['recognize', 'name-to-letter'], 12, seededRng(9));
    expect(qs).toHaveLength(12);
    for (const q of qs) expect(q.options).toContain(q.answer);
  });
});
