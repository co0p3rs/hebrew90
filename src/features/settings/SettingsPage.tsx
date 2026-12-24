import {
  AlertTriangle,
  Database,
  Download,
  HardDrive,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useFeedback } from '@/components/Feedback';
import { ConfirmDialog, He, Modal, PageHeader, Segmented, Toggle } from '@/components/ui';
import { createBackup, resetAllData, resetProgress, restoreBackup } from '@/db/backup';
import { db } from '@/db/database';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/useSettings';
import { useSpeech } from '@/hooks/useSpeech';
import { backupSummary, parseBackup, type BackupFile } from '@/services/backup';
import { SyncSection } from './SyncSection';
import type { ExercisePreferences, ThemePreference } from '@/types';
import { formatDateTime, toDateKey } from '@/utils/date';
import { downloadJson, readFileAsText } from '@/utils/download';

function Section({
  title,
  children,
  icon,
}: {
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <section className="card space-y-2">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

export function SettingsPage() {
  const s = useSettings();
  const speech = useSpeech();
  const { toast } = useFeedback();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null);
  const [backupErrors, setBackupErrors] = useState<string[] | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [confirm, setConfirm] = useState<null | 'progress' | 'all' | 'restore'>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const lastBackup = useLiveQuery(() => db.meta.get('lastBackupAt'), []);

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);

  const ex = (patch: Partial<ExercisePreferences>) =>
    void updateSettings({ exercise: { ...s.exercise, ...patch } });

  const exportBackup = async () => {
    const b = await createBackup();
    downloadJson(b, `hebrew90-backup-${toDateKey()}.json`);
    await db.meta.put({ key: 'lastBackupAt', value: new Date().toISOString() });
    toast({
      tone: 'success',
      title: 'Резервная копия сохранена',
      body: 'Храните файл в надёжном месте (например, в облаке).',
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Настройки" />

      <Section title="Профиль и цель">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="st-name">
              Имя
            </label>
            <input
              id="st-name"
              className="input"
              defaultValue={s.name}
              onBlur={(e) => void updateSettings({ name: e.target.value.trim() })}
            />
          </div>
          <div>
            <label className="label" htmlFor="st-start">
              Дата начала 90-дневной программы
            </label>
            <input
              id="st-start"
              type="date"
              className="input"
              value={s.startDate}
              max={toDateKey()}
              onChange={(e) => e.target.value && void updateSettings({ startDate: e.target.value })}
            />
          </div>
        </div>
        <div className="pt-2">
          <div className="label">Ежедневная цель</div>
          <Segmented
            label="Ежедневная цель"
            value={s.dailyGoalXp}
            onChange={(v) => void updateSettings({ dailyGoalXp: v })}
            options={[20, 50, 100, 150].map((v) => ({ value: v, label: `${v} XP` }))}
          />
        </div>
      </Section>

      <Section title="Внешний вид">
        <div className="label">Тема</div>
        <Segmented<ThemePreference>
          label="Тема"
          value={s.theme}
          onChange={(v) => void updateSettings({ theme: v })}
          options={[
            { value: 'system', label: 'Как в системе' },
            { value: 'light', label: 'Светлая' },
            { value: 'dark', label: 'Тёмная' },
          ]}
        />
        <Toggle
          id="st-tr"
          label="Показывать транскрипцию"
          description="Русская транскрипция с ударением под словами на иврите"
          checked={s.showTranscription}
          onChange={(v) => void updateSettings({ showTranscription: v })}
        />
        <Toggle
          id="st-nikud"
          label="Показывать огласовки (никуд)"
          description="Если они есть у слова. При проверке ответов огласовки всегда игнорируются."
          checked={s.showNikud}
          onChange={(v) => void updateSettings({ showNikud: v })}
        />
      </Section>

      <Section title="Произношение" icon={<Volume2 size={18} />}>
        {speech.available ? (
          <p className="text-sm">
            Голос иврита: <strong>{speech.voiceName}</strong>
          </p>
        ) : (
          <div
            className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
            role="note"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>
              {speech.supported
                ? 'В этом браузере/системе не установлен голос для иврита (he-IL).'
                : 'Этот браузер не поддерживает синтез речи.'}{' '}
              Упражнения на аудирование отключены — Hebrew90 намеренно не использует русский или английский
              голос вместо иврита. Установите голос иврита в настройках системы (macOS/iOS: «Устной контент» →
              голос Carmit; Windows: «Время и язык → Речь»; Android: Google TTS → иврит) или откройте
              приложение в Chrome/Edge.
            </span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <label className="label mb-0" htmlFor="st-rate">
            Скорость: {s.speechRate.toFixed(2)}×
          </label>
          <input
            id="st-rate"
            type="range"
            min={0.5}
            max={1.3}
            step={0.05}
            value={s.speechRate}
            onChange={(e) => void updateSettings({ speechRate: Number(e.target.value) })}
            className="w-48 accent-brand-600"
          />
          <button
            className="btn-secondary btn-sm"
            disabled={!speech.available}
            onClick={() => void speech.speak('שלום, מה נשמע?')}
          >
            Проверить: <He>שלום, מה נשמע?</He>
          </button>
        </div>
      </Section>

      <Section title="Упражнения">
        <div className="label">Вопросов в занятии</div>
        <Segmented
          label="Вопросов в занятии"
          value={s.exercise.questionsPerSession}
          onChange={(v) => ex({ questionsPerSession: v })}
          options={[8, 12, 16, 20].map((v) => ({ value: v, label: String(v) }))}
        />
        <Toggle
          id="st-listen"
          label="Упражнения на аудирование"
          description={speech.available ? undefined : 'Недоступно: нет голоса иврита'}
          checked={s.exercise.enableListening}
          onChange={(v) => ex({ enableListening: v })}
        />
        <Toggle
          id="st-type"
          label="Письменные ответы"
          description="Ввод слов и предложений с клавиатуры"
          checked={s.exercise.enableTyping}
          onChange={(v) => ex({ enableTyping: v })}
        />
        <Toggle
          id="st-kb"
          label="Экранная клавиатура иврита"
          description="Показывать по умолчанию"
          checked={s.exercise.showHebrewKeyboard}
          onChange={(v) => ex({ showHebrewKeyboard: v })}
        />
        <Toggle
          id="st-map"
          label="Физическая клавиатура → иврит"
          description="Печатать на иврите с любой раскладкой: клавиши переводятся по израильской раскладке"
          checked={s.exercise.mapPhysicalKeyboard}
          onChange={(v) => ex({ mapPhysicalKeyboard: v })}
        />
        <Toggle
          id="st-auto"
          label="Автоматически озвучивать реплики в диалогах"
          checked={s.exercise.autoPlayAudio}
          onChange={(v) => ex({ autoPlayAudio: v })}
        />
      </Section>

      <SyncSection />

      <Section title="Резервное копирование" icon={<Database size={18} />}>
        <div
          className="flex items-start gap-2 rounded-2xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-100"
          role="note"
        >
          <HardDrive size={18} className="mt-0.5 shrink-0" />
          <span>
            Все данные хранятся только в этом браузере (IndexedDB). Они могут быть удалены при очистке данных
            сайта, в приватном режиме или браузером при нехватке места. Без синхронизации через Gist (выше)
            данные между устройствами не переносятся. Регулярно сохраняйте резервную копию — чтобы перенести
            прогресс на другое устройство, экспортируйте копию здесь и импортируйте её там.
            {persisted === false && ' Браузер пока не гарантирует постоянное хранение.'}
          </span>
        </div>
        <p className="muted text-sm">
          Последняя копия:{' '}
          {lastBackup?.value ? formatDateTime(String(lastBackup.value)) : 'ещё не создавалась'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => void exportBackup()}>
            <Download size={18} /> Экспорт полной копии
          </button>
          <button className="btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={18} /> Восстановить из копии
          </button>
          {persisted === false && navigator.storage?.persist && (
            <button
              className="btn-ghost"
              onClick={async () => {
                const ok = await navigator.storage.persist();
                setPersisted(ok);
                toast({
                  tone: ok ? 'success' : 'info',
                  title: ok ? 'Постоянное хранение включено' : 'Браузер отклонил запрос постоянного хранения',
                });
              }}
            >
              Запросить постоянное хранение
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          data-testid="backup-file-input"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const res = parseBackup(await readFileAsText(f));
            if (res.ok) {
              setBackupErrors(null);
              setPendingBackup(res.backup);
            } else setBackupErrors(res.errors);
          }}
        />
        {backupErrors && (
          <ul
            role="alert"
            className="rounded-2xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200"
          >
            <li className="font-semibold">Файл не прошёл проверку:</li>
            {backupErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Сброс" icon={<AlertTriangle size={18} />}>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => setConfirm('progress')}>
            <RotateCcw size={18} /> Сбросить прогресс
          </button>
          <button className="btn-danger" onClick={() => setConfirm('all')}>
            <Trash2 size={18} /> Удалить все данные
          </button>
        </div>
      </Section>

      <p className="muted text-center text-xs">
        Hebrew90 · бесплатно, без рекламы, без аналитики · работает офлайн
      </p>

      <Modal
        open={!!pendingBackup}
        onClose={() => setPendingBackup(null)}
        title="Восстановление из копии"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setPendingBackup(null)}>
              Отмена
            </button>
            <button
              className={restoreMode === 'replace' ? 'btn-danger' : 'btn-primary'}
              onClick={() => setConfirm('restore')}
            >
              Восстановить
            </button>
          </>
        }
      >
        {pendingBackup &&
          (() => {
            const sum = backupSummary(pendingBackup);
            return (
              <div className="space-y-4 text-sm" data-testid="backup-preview">
                <p>
                  Копия от <strong>{formatDateTime(sum.exportedAt)}</strong>: {sum.words} слов, {sum.lessons}{' '}
                  уроков, {sum.sessions} занятий, {sum.activeDays} дней активности, {sum.xp} XP.
                </p>
                <Segmented
                  label="Режим восстановления"
                  value={restoreMode}
                  onChange={setRestoreMode}
                  options={[
                    { value: 'merge', label: 'Объединить' },
                    { value: 'replace', label: 'Заменить всё' },
                  ]}
                />
                <p className="muted">
                  {restoreMode === 'merge'
                    ? 'Объединение добавит недостающие данные из копии и сохранит текущие. Для каждого слова останется самый свежий прогресс повторения.'
                    : 'Замена удалит все текущие данные на этом устройстве и заменит их данными из копии.'}
                </p>
              </div>
            );
          })()}
      </Modal>

      <ConfirmDialog
        open={confirm === 'restore'}
        danger={restoreMode === 'replace'}
        title={restoreMode === 'replace' ? 'Заменить все данные?' : 'Объединить с копией?'}
        confirmLabel={restoreMode === 'replace' ? 'Заменить' : 'Объединить'}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          if (!pendingBackup) return;
          try {
            await restoreBackup(pendingBackup, restoreMode);
            toast({ tone: 'success', title: 'Данные восстановлены' });
          } catch (e) {
            toast({ tone: 'error', title: 'Ошибка восстановления', body: (e as Error).message });
          }
          setConfirm(null);
          setPendingBackup(null);
        }}
      >
        {restoreMode === 'replace'
          ? 'Текущие данные будут удалены без возможности восстановления. Рекомендуем сначала экспортировать текущую копию.'
          : 'Данные из копии будут добавлены к текущим.'}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'progress'}
        danger
        title="Сбросить прогресс?"
        confirmLabel="Сбросить"
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await resetProgress();
          setConfirm(null);
          toast({ tone: 'success', title: 'Прогресс сброшен' });
        }}
      >
        Будут удалены XP, серии, история ответов, интервалы повторения, достижения и прохождение уроков.
        Словарь, уроки и настройки останутся.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'all'}
        danger
        title="Удалить все данные?"
        confirmLabel="Удалить всё"
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await resetAllData();
          setConfirm(null);
          toast({ tone: 'success', title: 'Все данные удалены', body: 'Встроенный урок 1 восстановлен.' });
        }}
      >
        Будут удалены все слова, импортированные уроки, прогресс и настройки. Действие необратимо. Встроенный
        урок 1 будет создан заново.
      </ConfirmDialog>
    </div>
  );
}
