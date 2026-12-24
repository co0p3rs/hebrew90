import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { tr } from '@/i18n';

/**
 * Registers the service worker (production only) and asks before activating a new version,
 * so an update never interrupts a lesson. IndexedDB data is untouched by updates.
 */
export function UpdatePrompt() {
  const [update, setUpdate] = useState<null | ((reload?: boolean) => Promise<void>)>(null);
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let cancelled = false;
    void import('virtual:pwa-register').then(({ registerSW }) => {
      if (cancelled) return;
      const updateSW = registerSW({
        onNeedRefresh: () => setUpdate(() => updateSW),
        onOfflineReady: () => {
          setOfflineReady(true);
          setTimeout(() => setOfflineReady(false), 5000);
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (update) {
    return (
      <div
        role="status"
        className="fixed inset-x-3 bottom-24 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-brand-200 bg-white p-4 shadow-lg dark:border-brand-800 dark:bg-ink-900 lg:bottom-6"
      >
        <RefreshCw className="shrink-0 text-brand-600" size={20} />
        <div className="flex-1 text-sm">
          <div className="font-semibold">{tr('Доступна новая версия', 'A new version is available')}</div>
          <div className="muted">{tr('Ваш прогресс сохранится.', 'Your progress will be kept.')}</div>
        </div>
        <button className="btn-ghost btn-sm" onClick={() => setUpdate(null)}>
          {tr('Позже', 'Later')}
        </button>
        <button className="btn-primary btn-sm" onClick={() => void update(true)}>
          {tr('Обновить', 'Update')}
        </button>
      </div>
    );
  }
  if (offlineReady) {
    return (
      <div
        role="status"
        className="fixed inset-x-3 bottom-24 z-[60] mx-auto max-w-md rounded-2xl bg-ink-900 p-3 text-center text-sm text-white shadow-lg lg:bottom-6"
      >
        {tr('Приложение готово к работе офлайн', 'The app is ready to work offline')}
      </div>
    );
  }
  return null;
}
