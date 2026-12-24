// Local-calendar date helpers. Dates are stored as "YYYY-MM-DD" in the user's local timezone.

import { getLang, tr, trPlural } from '@/i18n';

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Whole calendar days from a to b (b - a). DST-safe because we compare at local noon. */
export function daysBetween(a: string, b: string): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  da.setHours(12);
  db.setHours(12);
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

export function lastNDays(n: number, today: string = toDateKey()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDays(today, -i));
  return out;
}

const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RU_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const RU_MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

export function weekdayShort(key: string): string {
  const day = parseDateKey(key).getDay();
  return (getLang() === 'en' ? EN_WEEKDAYS[day] : RU_WEEKDAYS[day]) ?? '';
}

export function formatDayMonth(key: string): string {
  const d = parseDateKey(key);
  if (getLang() === 'en') return `${d.getDate()} ${EN_MONTHS[d.getMonth()]}`;
  return `${d.getDate()} ${RU_MONTHS_GEN[d.getMonth()]}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${formatDayMonth(toDateKey(d))}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatRelativeDue(iso: string | null, now: Date = new Date()): string {
  if (!iso) return tr('не запланировано', 'not scheduled');
  const due = new Date(iso);
  if (due.getTime() <= now.getTime()) return tr('сейчас', 'now');
  const days = daysBetween(toDateKey(now), toDateKey(due));
  if (days === 0) return tr('сегодня', 'today');
  if (days === 1) return tr('завтра', 'tomorrow');
  const unit = trPlural(days, ['день', 'дня', 'дней'], ['day', 'days']);
  return tr(`через ${days} ${unit}`, `in ${days} ${unit}`);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const hU = tr('ч', 'h');
  const mU = tr('мин', 'min');
  if (h > 0) return `${h} ${hU} ${m} ${mU}`;
  if (m > 0) return `${m} ${mU}`;
  return `${s} ${tr('с', 's')}`;
}

export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
