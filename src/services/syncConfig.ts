// Sync settings live in localStorage on purpose: they are never included in backups
// or in the synced data, so the token never leaves this device except to api.github.com.

export interface SyncConfig {
  token: string;
  login: string;
  gistId: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
}

const KEY = 'hebrew90-gist-sync';
const listeners = new Set<() => void>();
let cache: SyncConfig | null | undefined;

export function readSyncConfig(): SyncConfig | null {
  if (cache !== undefined) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as SyncConfig) : null;
  } catch {
    cache = null;
  }
  return cache;
}

export function writeSyncConfig(cfg: SyncConfig | null): void {
  cache = cfg;
  try {
    if (cfg) localStorage.setItem(KEY, JSON.stringify(cfg));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: keep in memory for this session */
  }
  listeners.forEach((l) => l());
}

export function patchSyncConfig(patch: Partial<SyncConfig>): void {
  const cur = readSyncConfig();
  if (cur) writeSyncConfig({ ...cur, ...patch });
}

export function subscribeSyncConfig(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
