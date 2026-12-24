import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import { defaultSettings, withDefaults } from '@/db/settings';
import type { UserSettings } from '@/types';

const fallback = defaultSettings();

export function useSettings(): UserSettings {
  return useLiveQuery(async () => withDefaults(await db.settings.get('user')), [], fallback);
}
