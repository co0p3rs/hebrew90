import lesson001 from '@/data/lesson-001.json';
import { validateLessonFile } from '@/services/lessonSchema';
import { tr } from '@/i18n';
import { db } from './database';
import { applyLessonImport } from './lessons';
import { defaultSettings } from './settings';

/** Bump when built-in content changes. Re-seeding updates content but never progress or user edits. */
export const SEED_VERSION = 2;

let seeding: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  seeding ??= doSeed().finally(() => {
    seeding = null;
  });
  return seeding;
}

async function doSeed(): Promise<void> {
  const meta = await db.meta.get('seedVersion');
  const current = typeof meta?.value === 'number' ? meta.value : 0;

  if (!(await db.settings.get('user'))) {
    await db.settings.add(defaultSettings()).catch(() => undefined);
  }
  if (!(await db.meta.get('createdAt'))) {
    await db.meta.put({ key: 'createdAt', value: new Date().toISOString() });
  }
  if (current >= SEED_VERSION) return;

  const parsed = validateLessonFile(lesson001);
  if (!parsed.ok) {
    throw new Error(
      tr('Встроенный урок 1 не прошёл проверку: ', 'Built-in lesson 1 failed validation: ') +
        parsed.issues.map((i) => `${i.path}: ${i.message}`).join('; '),
    );
  }
  await applyLessonImport(parsed.data, 'overwrite', 'replace', { source: 'seed', respectUserEdits: true });
  await db.meta.put({ key: 'seedVersion', value: SEED_VERSION });
}
