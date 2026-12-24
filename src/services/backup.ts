import { z } from 'zod';
import type { ReviewState } from '@/types';
import { getLang, tr } from '@/i18n';
import { formatPath } from './lessonSchema';

export const BACKUP_FORMAT = 'hebrew90-backup';
export const BACKUP_VERSION = 1;

const record = z.record(z.unknown());
const withKey = (key: string) =>
  z.array(
    record.refine((r) => typeof r[key] === 'string' && (r[key] as string).length > 0, {
      message: `каждая запись должна иметь поле «${key}»`,
    }),
  );

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT, { errorMap: () => ({ message: 'это не файл резервной копии Hebrew90' }) }),
  version: z
    .number()
    .int()
    .min(1)
    .max(BACKUP_VERSION, { message: `версия копии новее приложения (поддерживается до ${BACKUP_VERSION})` }),
  exportedAt: z.string(),
  appVersion: z.string().optional(),
  data: z.object({
    settings: withKey('id').max(1),
    vocabulary: withKey('id'),
    reviews: withKey('wordId'),
    lessons: withKey('id'),
    lessonProgress: withKey('lessonId'),
    attempts: withKey('id'),
    sessions: withKey('id'),
    dailyActivity: withKey('date'),
    achievements: withKey('id'),
    letterStats: withKey('letter'),
    meta: withKey('key'),
  }),
});

export type BackupFile = z.infer<typeof backupSchema>;
export type BackupData = BackupFile['data'];

/** Schema messages are written in Russian (built at module load); translate them when reported. */
function localizeBackupMessage(message: string): string {
  if (getLang() !== 'en') return message;
  if (message === 'это не файл резервной копии Hebrew90') return 'this is not a Hebrew90 backup file';
  let m = message.match(/^каждая запись должна иметь поле «(.*)»$/);
  if (m) return `every record must have the “${m[1]}” field`;
  m = message.match(/^версия копии новее приложения \(поддерживается до (.*)\)$/);
  if (m) return `the backup version is newer than the app (up to ${m[1]} is supported)`;
  return message;
}

export type BackupParse = { ok: true; backup: BackupFile } | { ok: false; errors: string[] };

export function parseBackup(raw: string): BackupParse {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    return {
      ok: false,
      errors: [tr(`Некорректный JSON: ${(e as Error).message}`, `Invalid JSON: ${(e as Error).message}`)],
    };
  }
  const res = backupSchema.safeParse(json);
  if (!res.success)
    return {
      ok: false,
      errors: res.error.issues
        .slice(0, 20)
        .map((i) => `${formatPath(i.path)}: ${localizeBackupMessage(i.message)}`),
    };
  return { ok: true, backup: res.data };
}

export function backupSummary(b: BackupFile) {
  const d = b.data;
  return {
    exportedAt: b.exportedAt,
    words: d.vocabulary.length,
    lessons: d.lessons.length,
    sessions: d.sessions.length,
    activeDays: d.dailyActivity.length,
    xp: d.dailyActivity.reduce((s, r) => s + (typeof r.xp === 'number' ? r.xp : 0), 0),
  };
}

type Row = Record<string, unknown>;

/** Choose which review state wins when merging: the more recently reviewed one. */
export function pickReview(a: ReviewState, b: ReviewState): ReviewState {
  const ta = a.lastReviewedAt ? Date.parse(a.lastReviewedAt) : 0;
  const tb = b.lastReviewedAt ? Date.parse(b.lastReviewedAt) : 0;
  return tb > ta ? b : a;
}

/**
 * Merge rules (local = current device, incoming = backup):
 * - vocabulary / lessons: keep local copies, add missing ones (incoming wins only if local is missing);
 * - reviews: the more recently reviewed state wins;
 * - attempts / sessions / achievements: union by id (achievements keep the earliest unlock date);
 * - daily activity: per date, the record with more XP wins (avoids double counting the same day);
 * - lesson progress: union, keeping the better result;
 * - settings: local settings are kept.
 */
export function mergeRows(table: keyof BackupData, local: Row[], incoming: Row[]): Row[] {
  const keyOf: Record<keyof BackupData, string> = {
    settings: 'id',
    vocabulary: 'id',
    reviews: 'wordId',
    lessons: 'id',
    lessonProgress: 'lessonId',
    attempts: 'id',
    sessions: 'id',
    dailyActivity: 'date',
    achievements: 'id',
    letterStats: 'letter',
    meta: 'key',
  };
  const key = keyOf[table];
  const map = new Map<string, Row>(local.map((r) => [String(r[key]), r]));
  for (const inc of incoming) {
    const k = String(inc[key]);
    const loc = map.get(k);
    if (!loc) {
      map.set(k, inc);
      continue;
    }
    switch (table) {
      case 'reviews':
        map.set(
          k,
          pickReview(loc as unknown as ReviewState, inc as unknown as ReviewState) as unknown as Row,
        );
        break;
      case 'dailyActivity':
        if (Number(inc.xp ?? 0) > Number(loc.xp ?? 0)) map.set(k, inc);
        break;
      case 'achievements':
        if (String(inc.unlockedAt) < String(loc.unlockedAt)) map.set(k, inc);
        break;
      case 'lessonProgress':
        map.set(k, {
          ...loc,
          timesCompleted: Math.max(Number(loc.timesCompleted ?? 0), Number(inc.timesCompleted ?? 0)),
          bestAccuracy: Math.max(Number(loc.bestAccuracy ?? 0), Number(inc.bestAccuracy ?? 0)),
          completedAt: loc.completedAt ?? inc.completedAt ?? null,
          completionBonusAwarded: Boolean(loc.completionBonusAwarded) || Boolean(inc.completionBonusAwarded),
        });
        break;
      case 'letterStats':
        if (
          Number(inc.correct ?? 0) + Number(inc.incorrect ?? 0) >
          Number(loc.correct ?? 0) + Number(loc.incorrect ?? 0)
        )
          map.set(k, inc);
        break;
      default:
        break; // keep local
    }
  }
  return [...map.values()];
}
