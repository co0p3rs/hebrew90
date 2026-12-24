// Two-language support (Russian / English) for both the interface and the learning content.
//
// UI text:   tr('Словарь', 'Vocabulary')  — call it at render time, never at module scope.
// Content:   any content object may carry an `en` object with English overrides
//            (e.g. { translation: 'Уставший', en: { translation: 'Tired' } }).
//            loc()/deepLoc() return the object with those overrides applied when English is active.
// Changing the language remounts the app, so everything re-renders with the new language.

export type Lang = 'ru' | 'en';
export const LANGS: { value: Lang; label: string; native: string }[] = [
  { value: 'ru', label: 'Русский', native: 'Русский → иврит' },
  { value: 'en', label: 'English', native: 'English → Hebrew' },
];

const KEY = 'hebrew90-lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ru' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  if (
    typeof navigator !== 'undefined' &&
    navigator.language &&
    !navigator.language.toLowerCase().startsWith('ru')
  ) {
    // Russian stays the default for this course; English is used only when the browser clearly is not Russian
    // and the user has not chosen yet.
    return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'ru';
  }
  return 'ru';
}

let current: Lang = initialLang();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

/** Pick the string for the active language. */
export function tr(ru: string, en: string): string {
  return current === 'en' ? en : ru;
}

/** Plural forms: Russian needs three (1 / 2–4 / 5+), English two. */
export function trPlural(n: number, ru: [string, string, string], en: [string, string]): string {
  if (current === 'en') return n === 1 ? en[0] : en[1];
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return ru[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return ru[1];
  return ru[2];
}

type WithEn = { en?: Record<string, unknown> };

/** Shallow: apply the `en` overrides of one object. */
export function loc<T extends object>(obj: T): T {
  const en = (obj as WithEn).en;
  if (current !== 'en' || !en) return obj;
  const out = { ...obj } as Record<string, unknown>;
  for (const [k, v] of Object.entries(en)) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out as T;
}

/** Deep: apply `en` overrides on every nested object and array (lessons, words, dialogues…). */
export function deepLoc<T>(value: T): T {
  if (current !== 'en') return value;
  return walk(value) as T;
}

function walk(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(walk);
  if (!v || typeof v !== 'object') return v;
  const merged = loc(v as object) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(merged)) out[k] = k === 'en' ? val : walk(val);
  return out;
}

/** True when the content has an English version (used to warn about untranslated lessons). */
export function hasEnglish(obj: object | null | undefined): boolean {
  return !!obj && !!(obj as WithEn).en;
}

/** Locale for Intl/number formatting. */
export function locale(): string {
  return current === 'en' ? 'en-GB' : 'ru-RU';
}
