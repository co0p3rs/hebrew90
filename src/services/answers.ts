import { canonicalFinals, normalizeHebrew } from '@/utils/hebrew';
import { levenshtein, normalizeRussian } from '@/utils/russian';
import { tr } from '@/i18n';

export type AnswerVerdict =
  | { correct: true; exact: boolean; note?: string; matched: string }
  | { correct: false; note?: string; closest: string };

/**
 * Check a typed Hebrew answer.
 * Nikud and punctuation are ignored. Letters must match exactly — except that a
 * regular letter typed in word-final position instead of its final form (כ/ך, מ/ם, נ/ן, פ/ף, צ/ץ)
 * is accepted with a note, because it is the same letter written in a different shape.
 */
export function checkHebrewAnswer(input: string, accepted: readonly string[]): AnswerVerdict {
  const given = normalizeHebrew(input);
  const fallback = accepted[0] ?? '';
  if (!given) return { correct: false, closest: fallback, note: tr('Ответ пустой.', 'The answer is empty.') };

  for (const a of accepted) {
    if (normalizeHebrew(a) === given) return { correct: true, exact: true, matched: a };
  }
  for (const a of accepted) {
    const na = normalizeHebrew(a);
    if (canonicalFinals(na) === canonicalFinals(given)) {
      return {
        correct: true,
        exact: false,
        matched: a,
        note: tr(
          'Почти идеально: проверьте конечные формы букв (ך ם ן ף ץ) в конце слова.',
          'Almost perfect: check the final letter forms (ך ם ן ף ץ) at the end of the word.',
        ),
      };
    }
  }
  return { correct: false, closest: fallback };
}

/**
 * Check a typed Russian answer. Case, ё/е, stress marks and punctuation are ignored.
 * A single-letter typo is tolerated for answers of 5+ letters.
 */
export function checkRussianAnswer(input: string, accepted: readonly string[]): AnswerVerdict {
  const given = normalizeRussian(input);
  const fallback = accepted[0] ?? '';
  if (!given) return { correct: false, closest: fallback, note: tr('Ответ пустой.', 'The answer is empty.') };

  const variants = expandRussianVariants(accepted);
  for (const v of variants) {
    if (normalizeRussian(v) === given) return { correct: true, exact: true, matched: v };
  }
  for (const v of variants) {
    const nv = normalizeRussian(v);
    if (nv.length >= 5 && levenshtein(nv, given) === 1) {
      return {
        correct: true,
        exact: false,
        matched: v,
        note: tr(`Засчитано с опечаткой. Правильно: «${v}».`, `Accepted with a typo. Correct: “${v}”.`),
      };
    }
  }
  return { correct: false, closest: fallback };
}

/** Accept "Нет, не" as both "нет" and "не"; strip parenthesised clarifications like "ты (м.р.)". */
export function expandRussianVariants(accepted: readonly string[]): string[] {
  const out = new Set<string>();
  for (const a of accepted) {
    const withoutParens = a.replace(/\([^)]*\)/g, ' ').trim();
    out.add(a);
    if (withoutParens) out.add(withoutParens);
    for (const part of withoutParens.split(/[,;/]/)) {
      const p = part.trim();
      if (p) out.add(p);
    }
  }
  return [...out];
}

/** Compare a sentence assembled from tiles against accepted Hebrew sentences. */
export function checkSentence(tiles: readonly string[], accepted: readonly string[]): AnswerVerdict {
  return checkHebrewAnswer(tiles.join(' '), accepted);
}

/** Split a Hebrew sentence into word tiles (punctuation dropped, nikud kept for display). */
export function sentenceToTiles(sentence: string): string[] {
  return sentence
    .replace(/[.,!?;:«»"]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}
