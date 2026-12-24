import { describe, expect, it } from 'vitest';
import { canonicalFinals, containsHebrew, normalizeHebrew, stripNikud } from '@/utils/hebrew';
import { normalizeRussian } from '@/utils/russian';

describe('Hebrew normalisation', () => {
  it('strips nikud and cantillation', () => {
    expect(stripNikud('שָׁלוֹם')).toBe('שלום');
    expect(stripNikud('אֲנִי עָיֵף')).toBe('אני עיף');
    expect(stripNikud('צָרִיךְ')).toBe('צריך');
  });

  it('removes punctuation, maqaf and extra whitespace', () => {
    expect(normalizeHebrew('  הכל בסדר,   תודה. מה איתך?  ')).toBe('הכל בסדר תודה מה איתך');
    expect(normalizeHebrew('בית־ספר')).toBe('בית ספר');
  });

  it('never substitutes different letters', () => {
    expect(normalizeHebrew('קפה')).not.toBe(normalizeHebrew('כפה'));
    expect(normalizeHebrew('תודה')).not.toBe(normalizeHebrew('טודה'));
  });

  it('canonicalises word-final letters', () => {
    expect(canonicalFinals('צריכ')).toBe('צריך');
    expect(canonicalFinals('שלומ')).toBe('שלום');
    expect(canonicalFinals('צריכה')).toBe('צריכה');
  });

  it('detects Hebrew text', () => {
    expect(containsHebrew('Привет שלום')).toBe(true);
    expect(containsHebrew('Привет')).toBe(false);
  });
});

describe('Russian normalisation', () => {
  it('ignores case, ё, stress marks and punctuation', () => {
    expect(normalizeRussian('Всё нормально!')).toBe('все нормально');
    expect(normalizeRussian('Шало́м')).toBe('шалом');
    expect(normalizeRussian('А у тебя?')).toBe('а у тебя');
  });
});
