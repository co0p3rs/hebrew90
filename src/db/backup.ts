import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  mergeRows,
  type BackupData,
  type BackupFile,
} from '@/services/backup';
import { ALL_TABLES, db } from './database';
import { ensureSeeded } from './seed';

export const APP_VERSION = '1.0.0';

export async function createBackup(): Promise<BackupFile> {
  return db.transaction(
    'r',
    ALL_TABLES.map((t) => db.table(t)),
    async () => {
      const data = {} as Record<keyof BackupData, Record<string, unknown>[]>;
      for (const t of ALL_TABLES) data[t] = (await db.table(t).toArray()) as Record<string, unknown>[];
      return {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        appVersion: APP_VERSION,
        data,
      } as BackupFile;
    },
  );
}

export async function restoreBackup(backup: BackupFile, mode: 'replace' | 'merge'): Promise<void> {
  await db.transaction(
    'rw',
    ALL_TABLES.map((t) => db.table(t)),
    async () => {
      for (const t of ALL_TABLES) {
        const incoming = backup.data[t];
        if (mode === 'replace') {
          await db.table(t).clear();
          if (incoming.length) await db.table(t).bulkAdd(incoming);
        } else {
          const local = (await db.table(t).toArray()) as Record<string, unknown>[];
          const merged = mergeRows(t, local, incoming);
          if (merged.length) await db.table(t).bulkPut(merged);
        }
      }
      await db.meta.put({ key: 'lastRestoreAt', value: new Date().toISOString() });
    },
  );
  await ensureSeeded();
}

/** Clear learning progress but keep vocabulary, lessons and settings. */
export async function resetProgress(): Promise<void> {
  const tables = [
    db.reviews,
    db.lessonProgress,
    db.attempts,
    db.sessions,
    db.dailyActivity,
    db.achievements,
    db.letterStats,
  ];
  await db.transaction('rw', tables, async () => {
    for (const t of tables) await t.clear();
  });
}

/** Delete everything and re-create the built-in content. */
export async function resetAllData(): Promise<void> {
  await db.transaction(
    'rw',
    ALL_TABLES.map((t) => db.table(t)),
    async () => {
      for (const t of ALL_TABLES) await db.table(t).clear();
    },
  );
  await ensureSeeded();
}
