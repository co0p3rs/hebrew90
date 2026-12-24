// Hebrew text utilities: nikud stripping, normalisation and final-letter handling.

/** Hebrew points (nikud), cantillation marks, dagesh, shin/sin dots, meteg, etc. */
const NIKUD_RE = /[֑-ׇֽֿׁׂׅׄ]/g;
const HEBREW_LETTER_RE = /[א-ת]/;

export const HEBREW_LETTERS = [
  'א',
  'ב',
  'ג',
  'ד',
  'ה',
  'ו',
  'ז',
  'ח',
  'ט',
  'י',
  'כ',
  'ל',
  'מ',
  'נ',
  'ס',
  'ע',
  'פ',
  'צ',
  'ק',
  'ר',
  'ש',
  'ת',
] as const;
export const FINAL_LETTERS = ['ך', 'ם', 'ן', 'ף', 'ץ'] as const;

export const FINAL_TO_REGULAR: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
export const REGULAR_TO_FINAL: Record<string, string> = { כ: 'ך', מ: 'ם', נ: 'ן', פ: 'ף', צ: 'ץ' };

export function stripNikud(text: string): string {
  return text.normalize('NFD').replace(NIKUD_RE, '').normalize('NFC');
}

export function containsHebrew(text: string): boolean {
  return HEBREW_LETTER_RE.test(text);
}

/**
 * Normalise Hebrew for answer comparison:
 * - removes nikud and cantillation;
 * - treats maqaf (־) and hyphens as spaces;
 * - unifies geresh/gershayim with ASCII quotes;
 * - removes punctuation and collapses whitespace.
 * Letters are never substituted — different letters stay different.
 */
export function normalizeHebrew(text: string): string {
  return stripNikud(text)
    .replace(/[־\-–—]/g, ' ')
    .replace(/[׳'`´]/g, "'")
    .replace(/[״"“”„]/g, '"')
    .replace(/[.,!?;:()[\]{}«»…‎‏‪-‮]/g, ' ')
    .replace(/['"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Replace word-final regular forms with final forms and vice versa, so we can detect final-letter slips. */
export function canonicalFinals(text: string): string {
  return text
    .split(' ')
    .map((w) => {
      if (!w) return w;
      const chars = [...w].map((c) => FINAL_TO_REGULAR[c] ?? c);
      const last = chars[chars.length - 1] ?? '';
      if (REGULAR_TO_FINAL[last]) chars[chars.length - 1] = REGULAR_TO_FINAL[last] as string;
      return chars.join('');
    })
    .join(' ');
}

/** Physical-key → Hebrew mapping for the standard Israeli (SI-1452) layout, by KeyboardEvent.code. */
export const PHYSICAL_KEY_TO_HEBREW: Record<string, string> = {
  KeyQ: '/',
  KeyW: "'",
  KeyE: 'ק',
  KeyR: 'ר',
  KeyT: 'א',
  KeyY: 'ט',
  KeyU: 'ו',
  KeyI: 'ן',
  KeyO: 'ם',
  KeyP: 'פ',
  KeyA: 'ש',
  KeyS: 'ד',
  KeyD: 'ג',
  KeyF: 'כ',
  KeyG: 'ע',
  KeyH: 'י',
  KeyJ: 'ח',
  KeyK: 'ל',
  KeyL: 'ך',
  Semicolon: 'ף',
  KeyZ: 'ז',
  KeyX: 'ס',
  KeyC: 'ב',
  KeyV: 'ה',
  KeyB: 'נ',
  KeyN: 'מ',
  KeyM: 'צ',
  Comma: 'ת',
  Period: 'ץ',
};

/** On-screen keyboard rows (Israeli layout order). */
export const HEBREW_KEYBOARD_ROWS: string[][] = [
  ['ק', 'ר', 'א', 'ט', 'ו', 'ן', 'ם', 'פ'],
  ['ש', 'ד', 'ג', 'כ', 'ע', 'י', 'ח', 'ל', 'ך', 'ף'],
  ['ז', 'ס', 'ב', 'ה', 'נ', 'מ', 'צ', 'ת', 'ץ'],
];
