import { describe, expect, it } from 'vitest';
import {
  checkHebrewAnswer,
  checkRussianAnswer,
  checkSentence,
  expandRussianVariants,
  sentenceToTiles,
} from '@/services/answers';

describe('checkHebrewAnswer', () => {
  it('accepts exact answers and ignores nikud', () => {
    expect(checkHebrewAnswer('עייף', ['עייף']).correct).toBe(true);
    expect(checkHebrewAnswer('שָׁלוֹם', ['שלום']).correct).toBe(true);
    expect(checkHebrewAnswer('שלום', ['שָׁלוֹם']).correct).toBe(true);
  });

  it('ignores punctuation and spacing', () => {
    expect(checkHebrewAnswer(' הכל בסדר, תודה ', ['הכל בסדר תודה']).correct).toBe(true);
  });

  it('rejects different letters', () => {
    expect(checkHebrewAnswer('כפה', ['קפה']).correct).toBe(false);
    expect(checkHebrewAnswer('טודה', ['תודה']).correct).toBe(false);
    expect(checkHebrewAnswer('סלום', ['שלום']).correct).toBe(false);
    expect(checkHebrewAnswer('עיף', ['עייף']).correct).toBe(false);
  });

  it('accepts a missing final form with a note', () => {
    const v = checkHebrewAnswer('צריכ', ['צריך']);
    expect(v.correct).toBe(true);
    expect(v.correct && v.exact).toBe(false);
    expect(v.note).toMatch(/конечные формы/);
  });

  it('rejects empty answers', () => {
    expect(checkHebrewAnswer('   ', ['שלום']).correct).toBe(false);
  });

  it('supports multiple accepted answers', () => {
    expect(checkHebrewAnswer('עכשיו אני עסוק', ['אני עסוק עכשיו', 'עכשיו אני עסוק']).correct).toBe(true);
  });
});

describe('checkRussianAnswer', () => {
  it('accepts any of several translations, case- and punctuation-insensitive', () => {
    const accepted = ['Уставший', 'устал', 'усталый'];
    expect(checkRussianAnswer('Устал.', accepted).correct).toBe(true);
    expect(checkRussianAnswer('УСТАВШИЙ', accepted).correct).toBe(true);
  });

  it('treats ё and е as equal', () => {
    expect(checkRussianAnswer('все нормально', ['Всё нормально']).correct).toBe(true);
  });

  it('splits comma-separated translations and drops parenthesised notes', () => {
    expect(checkRussianAnswer('не', ['Нет, не']).correct).toBe(true);
    expect(checkRussianAnswer('нет', ['Нет, не']).correct).toBe(true);
    expect(checkRussianAnswer('ты', ['Ты (к мужчине)']).correct).toBe(true);
    expect(expandRussianVariants(['Нет, не'])).toEqual(
      expect.arrayContaining(['нет', 'не'].map((x) => expect.stringMatching(new RegExp(`^${x}$`, 'i')))),
    );
  });

  it('tolerates a one-letter typo only in longer words', () => {
    const v = checkRussianAnswer('голодны', ['голодный']);
    expect(v.correct).toBe(true);
    expect(v.note).toMatch(/опечаткой/);
    expect(checkRussianAnswer('мв', ['мы']).correct).toBe(false);
  });

  it('rejects wrong translations', () => {
    expect(checkRussianAnswer('сегодня', ['сейчас', 'теперь']).correct).toBe(false);
  });
});

describe('sentence builder', () => {
  it('splits sentences into tiles without punctuation', () => {
    expect(sentenceToTiles('הכל בסדר, תודה. מה איתך?')).toEqual(['הכל', 'בסדר', 'תודה', 'מה', 'איתך']);
  });

  it('accepts alternative word orders', () => {
    const accepted = ['אני עסוק מאוד היום', 'היום אני עסוק מאוד'];
    expect(checkSentence(['היום', 'אני', 'עסוק', 'מאוד'], accepted).correct).toBe(true);
    expect(checkSentence(['מאוד', 'אני', 'עסוק', 'היום'], accepted).correct).toBe(false);
  });
});
