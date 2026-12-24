import { getLang } from '@/i18n';
import type { UserSettings } from '@/types';
import { toDateKey } from '@/utils/date';
import { db } from './database';

export function defaultSettings(): UserSettings {
  return {
    id: 'user',
    language: getLang(),
    name: '',
    dailyGoalXp: 50,
    theme: 'system',
    speechRate: 0.9,
    showTranscription: true,
    showNikud: false,
    startDate: toDateKey(),
    onboarded: false,
    exercise: {
      questionsPerSession: 12,
      enableListening: true,
      enableTyping: true,
      showHebrewKeyboard: true,
      mapPhysicalKeyboard: true,
      autoPlayAudio: false,
    },
  };
}

/** Merge stored settings with defaults so new settings added in updates get sane values. */
export function withDefaults(stored: Partial<UserSettings> | undefined): UserSettings {
  const d = defaultSettings();
  if (!stored) return d;
  return { ...d, ...stored, id: 'user', exercise: { ...d.exercise, ...(stored.exercise ?? {}) } };
}

export async function getSettings(): Promise<UserSettings> {
  return withDefaults(await db.settings.get('user'));
}

export async function updateSettings(patch: Partial<Omit<UserSettings, 'id'>>): Promise<UserSettings> {
  return db.transaction('rw', db.settings, async () => {
    const current = withDefaults(await db.settings.get('user'));
    const next = withDefaults({
      ...current,
      ...patch,
      exercise: { ...current.exercise, ...(patch.exercise ?? {}) },
    });
    await db.settings.put(next);
    return next;
  });
}
