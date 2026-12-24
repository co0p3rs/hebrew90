import { useSyncExternalStore } from 'react';
import { readSyncConfig, subscribeSyncConfig, type SyncConfig } from '@/services/syncConfig';

export function useSyncConfig(): SyncConfig | null {
  return useSyncExternalStore(subscribeSyncConfig, readSyncConfig, () => null);
}
