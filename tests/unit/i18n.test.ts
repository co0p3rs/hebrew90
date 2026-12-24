import { afterEach, describe, expect, it } from 'vitest';
import lesson001 from '@/data/lesson-001.json';
import { LETTERS, getLetters } from '@/data/alphabet';
import { BUILT_IN_DIALOGUES } from '@/data/conversations';
import { getMonths, getRoadmap, MONTHS, ROADMAP } from '@/data/roadmap';
import { buildWordSession, mcHebrewToRussian } from '@/features/exercises/engine/generate';
import { deepLoc, setLang, tr, trPlural } from '@/i18n';
import { ACHIEVEMENTS, achievementText } from '@/services/achievements';
import { checkRussianAnswer } from '@/services/answers';
import { lessonFromFile, vocabFromFile } from '@/services/lessonImport';
import { validateLessonFile } from '@/services/lessonSchema';
import { masteryLabel } from '@/services/srs';
import { seededRng } from '@/utils/random';

afterEach(() => setLang('ru'));

const parsed = validateLessonFile(lesson001);
if (!parsed.ok) throw new Error('lesson invalid');
const now = new Date().toISOString();

describe('i18n core', () => {
  it('switches strings and plurals', () => {
    expect(tr('Словарь', 'Vocabulary')).toBe('Словарь');
    expect(trPlural(3, ['слово', 'слова', 'слов'], ['word', 'words'])).toBe('слова');
    setLang('en');
    expect(tr('Словарь', 'Vocabulary')).toBe('Vocabulary');
    expect(trPlural(1, ['слово', 'слова', 'слов'], ['word', 'words'])).toBe('word');
    expect(masteryLabel('mastered')).toBe('Mastered');
  });

  it('deepLoc applies nested overrides only in English', () => {
    const obj = {
      translation: 'Кофе',
      forms: { m: { transcription: 'Кафэ́', en: { transcription: 'Kafé' } } },
      en: { translation: 'Coffee' },
    };
    expect(deepLoc(obj).translation).toBe('Кофе');
    setLang('en');
    const l = deepLoc(obj);
    expect(l.translation).toBe('Coffee');
    expect(l.forms.m.transcription).toBe('Kafé');
  });
});

describe('English content is complete', () => {
  it('lesson 1: schema keeps every en field and nothing is missing', () => {
    const l = parsed.data.lesson;
    expect(l.en?.title).toBe('Greetings and Small Talk');
    for (const v of l.vocabulary) {
      expect(v.en?.translation, v.id).toBeTruthy();
      expect(v.en?.transcription, v.id).toMatch(/^[A-Za-z]/);
      expect(v.en?.acceptedTranslations?.length, v.id).toBeGreaterThan(0);
      for (const f of Object.values(v.forms ?? {})) expect(f?.en?.transcription, v.id).toBeTruthy();
      for (const e of v.examples) expect(e.en?.translation, v.id).toBeTruthy();
    }
    for (const s of l.sentences) expect(s.en?.acceptedTranslations?.length, s.id).toBeGreaterThan(0);
    for (const g of l.grammar) expect(g.en?.explanation, g.id).toBeTruthy();
    for (const e of l.exercises) expect(e.en, e.id).toBeTruthy();
    for (const d of l.dialogues)
      for (const n of d.nodes) {
        expect(n.en?.translation, n.id).toBeTruthy();
        for (const r of n.responses) expect(r.en?.feedback, `${n.id}/${r.id}`).toBeTruthy();
      }
  });

  it('built-in dialogues, letters, roadmap and achievements have English', () => {
    for (const d of BUILT_IN_DIALOGUES) {
      expect(d.en?.title, d.id).toBeTruthy();
      for (const n of d.nodes) {
        expect(n.en?.transcription, `${d.id}/${n.id}`).toBeTruthy();
        for (const r of n.responses) expect(r.en?.feedback, `${d.id}/${n.id}/${r.id}`).toBeTruthy();
      }
    }
    for (const l of LETTERS) expect(l.en?.name, l.id).toBeTruthy();
    for (const t of ROADMAP) expect(t.en?.title, t.title).toBeTruthy();
    for (const m of MONTHS) expect((m as { en?: { title: string } }).en?.title).toBeTruthy();
    for (const a of ACHIEVEMENTS) expect(a.en?.title, a.id).toBeTruthy();
    setLang('en');
    expect(getLetters()[0]?.name).toBe('alef');
    expect(getRoadmap()[0]?.title).toBe('Greetings');
    expect(getMonths()[0]?.title).toBe('Foundations');
    expect(achievementText(ACHIEVEMENTS[0]!).title).toBe('First word');
  });

  it('English choice exercises keep the answer among the options', () => {
    setLang('en');
    const l = deepLoc(lessonFromFile(parsed.data, 'seed', now));
    for (const e of l.exercises) {
      if (e.type === 'choice' || e.type === 'gender-form') expect(e.options).toContain(e.answer);
      if (e.type === 'listening' && e.options) expect(e.options).toContain(e.translation);
    }
  });
});

describe('learning from English', () => {
  it('checks English answers', () => {
    setLang('en');
    const sentence = deepLoc(lessonFromFile(parsed.data, 'seed', now)).sentences.find(
      (s) => s.id === 's-001-7',
    );
    const accepted = [sentence!.translation, ...(sentence!.acceptedTranslations ?? [])];
    expect(checkRussianAnswer("Everything's fine, thanks. And you?", accepted).correct).toBe(true);
    expect(checkRussianAnswer('everything is fine thanks, and you', accepted).correct).toBe(true);
    expect(checkRussianAnswer('Good morning', accepted).correct).toBe(false);
  });

  it('generates questions with English translations and titles', () => {
    setLang('en');
    const words = parsed.data.lesson.vocabulary.map((v) =>
      deepLoc(vocabFromFile(v, 'lesson-001', 'seed', now)),
    );
    const tired = words.find((w) => w.id === 'word-tired')!;
    const q = mcHebrewToRussian(tired, words, seededRng(1));
    expect(q?.answer).toBe('Tired');
    expect(q?.options.every((o) => /^[A-Za-z]/.test(o))).toBe(true);
    expect(q?.title).toMatch(/[A-Za-z]/);
    const qs = buildWordSession(words, new Map(), words, {
      rng: seededRng(2),
      listeningAvailable: false,
      typingEnabled: true,
    });
    expect(qs.every((x) => !/[А-Яа-я]/.test(x.title))).toBe(true);
  });
});
