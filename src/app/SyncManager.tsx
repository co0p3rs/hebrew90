import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef } from 'react';
import { useFeedback } from '@/components/Feedback';
import { db } from '@/db/database';
import { syncNow } from '@/db/sync';
import { useSyncConfig } from '@/hooks/useSyncConfig';
import { tr } from '@/i18n';
import { SyncError } from '@/services/gistApi';

/**
 * Background sync with GitHub Gist (only when the user connected a token):
 * on app start, when the device comes back online, and a few seconds after
 * finished sessions, imported lessons or vocabulary changes.
 */
export function SyncManager() {
  const cfg = useSyncConfig();
  const enabled = !!cfg?.token;
  const { toast } = useFeedback();
  const lastSignature = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnedAuth = useRef(false);

  const signature = useLiveQuery(
    async () => {
      if (!enabled) return null;
      const [sessions, lessons, words, lastWord] = await Promise.all([
        db.sessions.count(),
        db.lessons.count(),
        db.vocabulary.count(),
        db.vocabulary.orderBy('updatedAt').last(),
      ]);
      return `${sessions}|${lessons}|${words}|${lastWord?.updatedAt ?? ''}`;
    },
    [enabled],
    null,
  );

  useEffect(() => {
    if (!enabled) return;
    const run = () => {
      if (!navigator.onLine) return;
      syncNow().catch((e: unknown) => {
        if (e instanceof SyncError && (e.kind === 'auth' || e.kind === 'scope') && !warnedAuth.current) {
          warnedAuth.current = true;
          toast({
            tone: 'error',
            title: tr('Синхронизация с GitHub не работает', 'GitHub sync is not working'),
            body: e.message,
          });
        }
      });
    };
    const schedule = (ms: number) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(run, ms);
    };
    if (signature !== null && signature !== lastSignature.current) {
      // First value: sync shortly after start; later changes: debounce.
      schedule(lastSignature.current === null ? 800 : 3000);
      lastSignature.current = signature;
    }
    const onOnline = () => schedule(500);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [enabled, signature, toast]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return null;
}
