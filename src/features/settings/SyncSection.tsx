import { Cloud, CloudOff, ExternalLink, KeyRound, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useFeedback } from '@/components/Feedback';
import { ConfirmDialog } from '@/components/ui';
import { connectGist, disconnectGist, syncNow } from '@/db/sync';
import { useOnline } from '@/hooks/useOnline';
import { useSyncConfig } from '@/hooks/useSyncConfig';
import { gistUrl } from '@/services/gistApi';
import { formatDateTime } from '@/utils/date';

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=Hebrew90%20sync';

export function SyncSection() {
  const cfg = useSyncConfig();
  const online = useOnline();
  const { toast } = useFeedback();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  const run = async (fn: () => Promise<unknown>, okTitle: string) => {
    setBusy(true);
    try {
      await fn();
      toast({ tone: 'success', title: okTitle });
      setToken('');
    } catch (e) {
      toast({
        tone: 'error',
        title: 'Синхронизация не удалась',
        body: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card space-y-3" data-testid="sync-section">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Cloud size={18} /> Синхронизация через GitHub Gist
      </h2>
      <p className="muted text-sm">
        Необязательно. Прогресс сохраняется в <strong>секретный</strong> Gist вашего аккаунта GitHub —
        бесплатно и без сервера. Так он не потеряется при очистке браузера и будет общим для телефона и
        компьютера. Синхронизация идёт автоматически: при открытии приложения, после каждого занятия и при
        появлении интернета.
      </p>

      {cfg ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-brand-50 p-3 text-sm dark:bg-brand-950/40" data-testid="sync-status">
            <div>
              Подключено к GitHub: <strong>@{cfg.login}</strong>
            </div>
            <div className="muted">
              Последняя синхронизация: {cfg.lastSyncAt ? formatDateTime(cfg.lastSyncAt) : 'ещё не было'}
            </div>
            {cfg.gistId && (
              <a
                className="inline-flex items-center gap-1 text-brand-700 underline dark:text-brand-300"
                href={gistUrl(cfg.login, cfg.gistId)}
                target="_blank"
                rel="noreferrer"
              >
                Открыть Gist <ExternalLink size={14} />
              </a>
            )}
          </div>
          {cfg.lastError && (
            <p
              role="alert"
              className="rounded-2xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200"
            >
              {cfg.lastError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-primary"
              disabled={busy || !online}
              onClick={() => void run(() => syncNow(), 'Прогресс синхронизирован')}
            >
              <RefreshCw size={18} className={busy ? 'animate-spin' : ''} /> Синхронизировать сейчас
            </button>
            <button className="btn-ghost" onClick={() => setConfirmOff(true)}>
              <CloudOff size={18} /> Отключить на этом устройстве
            </button>
          </div>
          {!online && (
            <p className="muted text-sm">Нет интернета — синхронизация выполнится, когда он появится.</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <ol className="list-decimal space-y-1 ps-5 text-sm">
            <li>
              Откройте{' '}
              <a
                className="text-brand-700 underline dark:text-brand-300"
                href={TOKEN_URL}
                target="_blank"
                rel="noreferrer"
              >
                создание токена на GitHub
              </a>{' '}
              (войдите в свой аккаунт). Право <strong>gist</strong> уже отмечено — больше ничего отмечать не
              нужно.
            </li>
            <li>
              В поле «Expiration» выберите «No expiration» (или срок подлиннее) и нажмите «Generate token».
            </li>
            <li>
              Скопируйте токен (начинается с ghp_) и вставьте ниже. На другом устройстве вставьте тот же
              токен.
            </li>
          </ol>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="gist-token">
              Токен GitHub
            </label>
            <input
              id="gist-token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              className="input font-mono text-sm"
              placeholder="ghp_…"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
            <button
              className="btn-primary shrink-0"
              disabled={busy || !token.trim() || !online}
              onClick={() => void run(() => connectGist(token), 'Синхронизация подключена')}
            >
              <KeyRound size={18} /> {busy ? 'Подключение…' : 'Подключить'}
            </button>
          </div>
          <p className="muted text-xs">
            Токен хранится только в этом браузере и отправляется только на api.github.com. Он не попадает в
            резервные копии и в сам Gist. Отозвать его можно в любой момент в настройках GitHub (Settings →
            Developer settings → Tokens).
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmOff}
        title="Отключить синхронизацию?"
        confirmLabel="Отключить"
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          disconnectGist();
          setConfirmOff(false);
          toast({
            tone: 'info',
            title: 'Синхронизация отключена на этом устройстве',
            body: 'Gist с прогрессом остался в вашем аккаунте GitHub.',
          });
        }}
      >
        Токен будет удалён с этого устройства. Прогресс на устройстве и Gist на GitHub останутся без
        изменений.
      </ConfirmDialog>
    </section>
  );
}
