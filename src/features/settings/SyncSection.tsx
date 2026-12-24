import { Cloud, CloudOff, ExternalLink, KeyRound, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useFeedback } from '@/components/Feedback';
import { ConfirmDialog } from '@/components/ui';
import { connectGist, disconnectGist, syncNow } from '@/db/sync';
import { useOnline } from '@/hooks/useOnline';
import { useSyncConfig } from '@/hooks/useSyncConfig';
import { gistUrl } from '@/services/gistApi';
import { formatDateTime } from '@/utils/date';
import { tr } from '@/i18n';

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
        title: tr('Синхронизация не удалась', 'Sync failed'),
        body: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card space-y-3" data-testid="sync-section">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Cloud size={18} /> {tr('Синхронизация через GitHub Gist', 'Sync via GitHub Gist')}
      </h2>
      <p className="muted text-sm">
        {tr('Необязательно. Прогресс сохраняется в', 'Optional. Your progress is saved to a')}{' '}
        <strong>{tr('секретный', 'secret')}</strong>{' '}
        {tr(
          'Gist вашего аккаунта GitHub — бесплатно и без сервера. Так он не потеряется при очистке браузера и будет общим для телефона и компьютера. Синхронизация идёт автоматически: при открытии приложения, после каждого занятия и при появлении интернета.',
          'Gist in your GitHub account — free and with no server. That way it is not lost when the browser is cleared and is shared between your phone and computer. Sync runs automatically: when the app opens, after each session and when the connection comes back.',
        )}
      </p>

      {cfg ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-brand-50 p-3 text-sm dark:bg-brand-950/40" data-testid="sync-status">
            <div>
              {tr('Подключено к GitHub:', 'Connected to GitHub:')} <strong>@{cfg.login}</strong>
            </div>
            <div className="muted">
              {tr('Последняя синхронизация:', 'Last sync:')}{' '}
              {cfg.lastSyncAt ? formatDateTime(cfg.lastSyncAt) : tr('ещё не было', 'never')}
            </div>
            {cfg.gistId && (
              <a
                className="inline-flex items-center gap-1 text-brand-700 underline dark:text-brand-300"
                href={gistUrl(cfg.login, cfg.gistId)}
                target="_blank"
                rel="noreferrer"
              >
                {tr('Открыть Gist', 'Open Gist')} <ExternalLink size={14} />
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
              onClick={() => void run(() => syncNow(), tr('Прогресс синхронизирован', 'Progress synced'))}
            >
              <RefreshCw size={18} className={busy ? 'animate-spin' : ''} />{' '}
              {tr('Синхронизировать сейчас', 'Sync now')}
            </button>
            <button className="btn-ghost" onClick={() => setConfirmOff(true)}>
              <CloudOff size={18} /> {tr('Отключить на этом устройстве', 'Disconnect on this device')}
            </button>
          </div>
          {!online && (
            <p className="muted text-sm">
              {tr(
                'Нет интернета — синхронизация выполнится, когда он появится.',
                'No internet connection — sync will run once you are back online.',
              )}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <ol className="list-decimal space-y-1 ps-5 text-sm">
            <li>
              {tr('Откройте', 'Open the')}{' '}
              <a
                className="text-brand-700 underline dark:text-brand-300"
                href={TOKEN_URL}
                target="_blank"
                rel="noreferrer"
              >
                {tr('создание токена на GitHub', 'GitHub token page')}
              </a>{' '}
              {tr('(войдите в свой аккаунт). Право', '(sign in to your account). The')} <strong>gist</strong>{' '}
              {tr(
                'уже отмечено — больше ничего отмечать не нужно.',
                'scope is already selected — nothing else needs to be checked.',
              )}
            </li>
            <li>
              {tr(
                'В поле «Expiration» выберите «No expiration» (или срок подлиннее) и нажмите «Generate token».',
                'Under “Expiration”, choose “No expiration” (or a long period) and click “Generate token”.',
              )}
            </li>
            <li>
              {tr(
                'Скопируйте токен (начинается с ghp_) и вставьте ниже. На другом устройстве вставьте тот же токен.',
                'Copy the token (it starts with ghp_) and paste it below. On your other device, paste the same token.',
              )}
            </li>
          </ol>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="gist-token">
              {tr('Токен GitHub', 'GitHub token')}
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
              onClick={() =>
                void run(() => connectGist(token), tr('Синхронизация подключена', 'Sync connected'))
              }
            >
              <KeyRound size={18} /> {busy ? tr('Подключение…', 'Connecting…') : tr('Подключить', 'Connect')}
            </button>
          </div>
          <p className="muted text-xs">
            {tr(
              'Токен хранится только в этом браузере и отправляется только на api.github.com. Он не попадает в резервные копии и в сам Gist. Отозвать его можно в любой момент в настройках GitHub (Settings → Developer settings → Tokens).',
              'The token is stored only in this browser and is sent only to api.github.com. It is never included in backups or in the Gist itself. You can revoke it at any time in GitHub settings (Settings → Developer settings → Tokens).',
            )}
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmOff}
        title={tr('Отключить синхронизацию?', 'Disconnect sync?')}
        confirmLabel={tr('Отключить', 'Disconnect')}
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          disconnectGist();
          setConfirmOff(false);
          toast({
            tone: 'info',
            title: tr('Синхронизация отключена на этом устройстве', 'Sync disconnected on this device'),
            body: tr(
              'Gist с прогрессом остался в вашем аккаунте GitHub.',
              'The Gist with your progress remains in your GitHub account.',
            ),
          });
        }}
      >
        {tr(
          'Токен будет удалён с этого устройства. Прогресс на устройстве и Gist на GitHub останутся без изменений.',
          'The token will be removed from this device. Progress on this device and the Gist on GitHub will stay unchanged.',
        )}
      </ConfirmDialog>
    </section>
  );
}
