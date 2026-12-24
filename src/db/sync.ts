import { parseBackup, type BackupFile } from '@/services/backup';
import {
  createGist,
  findGist,
  getLogin,
  readGist,
  SyncError,
  updateGist,
  type FetchLike,
} from '@/services/gistApi';
import { patchSyncConfig, readSyncConfig, writeSyncConfig } from '@/services/syncConfig';
import type { UserSettings } from '@/types';
import { createBackup, restoreBackup } from './backup';
import { db } from './database';
import { withDefaults } from './settings';
import { tr } from '@/i18n';

/**
 * What is synced: everything in the backup except the per-answer history (`attempts`, which only grows
 * and is not needed for progress) and device-specific meta entries. This keeps the gist small.
 */
export function toSyncPayload(b: BackupFile): BackupFile {
  return {
    ...b,
    data: {
      ...b.data,
      attempts: [],
      meta: b.data.meta.filter((m) => m.key === 'createdAt' || m.key === 'seedVersion'),
    },
  };
}

/** A fresh device adopts the remote profile; otherwise the earliest program start date wins. */
async function mergeSettings(remote: BackupFile): Promise<void> {
  const r = remote.data.settings[0] as Partial<UserSettings> | undefined;
  if (!r) return;
  await db.transaction('rw', db.settings, async () => {
    const local = withDefaults(await db.settings.get('user'));
    if (!local.onboarded && r.onboarded) {
      await db.settings.put(withDefaults({ ...r, id: 'user' }));
    } else if (typeof r.startDate === 'string' && r.startDate < local.startDate) {
      await db.settings.put({ ...local, startDate: r.startDate });
    }
  });
}

export interface SyncResult {
  gistId: string;
  pulled: boolean;
  created: boolean;
  at: string;
}

let running: Promise<SyncResult> | null = null;

/**
 * Two-way sync: download the gist, merge it into the local database (no data is lost — see
 * mergeRows in services/backup.ts), then upload the merged state. Concurrent calls share one run.
 */
export function syncNow(f?: FetchLike): Promise<SyncResult> {
  running ??= doSync(f).finally(() => {
    running = null;
  });
  return running;
}

async function doSync(f?: FetchLike): Promise<SyncResult> {
  const cfg = readSyncConfig();
  if (!cfg?.token) throw new SyncError(tr('Синхронизация не настроена.', 'Sync is not set up.'), 'auth');
  try {
    let gistId = cfg.gistId ?? (await findGist(cfg.token, f));
    let pulled = false;
    if (gistId) {
      const raw = await readGist(cfg.token, gistId, f);
      if (raw === null) {
        gistId = null; // gist was deleted — a new one is created below
      } else {
        const parsed = parseBackup(raw);
        if (!parsed.ok)
          throw new SyncError(
            tr(
              'Данные в Gist повреждены и не были загружены. Локальный прогресс не изменён.',
              'The data in the Gist is corrupted and was not loaded. Local progress is unchanged.',
            ),
            'format',
          );
        await restoreBackup(parsed.backup, 'merge');
        await mergeSettings(parsed.backup);
        pulled = true;
      }
    }
    const payload = JSON.stringify(toSyncPayload(await createBackup()));
    let created = false;
    if (gistId) await updateGist(cfg.token, gistId, payload, f);
    else {
      gistId = await createGist(cfg.token, payload, f);
      created = true;
    }
    const at = new Date().toISOString();
    patchSyncConfig({ gistId, lastSyncAt: at, lastError: null });
    return { gistId, pulled, created, at };
  } catch (e) {
    patchSyncConfig({ lastError: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

/** Validate the token, remember it locally and run the first sync. */
export async function connectGist(token: string, f?: FetchLike): Promise<SyncResult> {
  const clean = token.trim();
  if (!clean) throw new SyncError(tr('Вставьте токен GitHub.', 'Paste your GitHub token.'), 'auth');
  const login = await getLogin(clean, f);
  writeSyncConfig({ token: clean, login, gistId: null, lastSyncAt: null, lastError: null });
  try {
    return await syncNow(f);
  } catch (e) {
    if (e instanceof SyncError && (e.kind === 'auth' || e.kind === 'scope')) writeSyncConfig(null);
    throw e;
  }
}

/** Forget the token on this device. The gist itself stays on GitHub. */
export function disconnectGist(): void {
  writeSyncConfig(null);
}
