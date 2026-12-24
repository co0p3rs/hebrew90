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
import { getLang, LANGS, tr, type Lang } from '@/i18n';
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
      title: tr('Резервная копия сохранена', 'Backup saved'),
      body: tr(
        'Храните файл в надёжном месте (например, в облаке).',
        'Keep the file somewhere safe (for example, in cloud storage).',
      ),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={tr('Настройки', 'Settings')} />

      <Section title={tr('Язык', 'Language')}>
        <Segmented<Lang>
          label={tr('Язык', 'Language')}
          value={s.language}
          onChange={(v) => void updateSettings({ language: v })}
          options={LANGS.map((l) => ({ value: l.value, label: l.native }))}
        />
        <p className="muted text-sm">
          {tr(
            'Язык интерфейса и переводов. Иврит изучается с выбранного языка.',
            'Interface and translation language. You learn Hebrew from the selected language.',
          )}
        </p>
      </Section>

      <Section title={tr('Профиль и цель', 'Profile and goal')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="st-name">
              {tr('Имя', 'Name')}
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
              {tr('Дата начала 90-дневной программы', 'Start date of the 90-day programme')}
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
          <div className="label">{tr('Ежедневная цель', 'Daily goal')}</div>
          <Segmented
            label={tr('Ежедневная цель', 'Daily goal')}
            value={s.dailyGoalXp}
            onChange={(v) => void updateSettings({ dailyGoalXp: v })}
            options={[20, 50, 100, 150].map((v) => ({ value: v, label: `${v} XP` }))}
          />
        </div>
      </Section>

      <Section title={tr('Внешний вид', 'Appearance')}>
        <div className="label">{tr('Тема', 'Theme')}</div>
        <Segmented<ThemePreference>
          label={tr('Тема', 'Theme')}
          value={s.theme}
          onChange={(v) => void updateSettings({ theme: v })}
          options={[
            { value: 'system', label: tr('Как в системе', 'System') },
            { value: 'light', label: tr('Светлая', 'Light') },
            { value: 'dark', label: tr('Тёмная', 'Dark') },
          ]}
        />
        <Toggle
          id="st-tr"
          label={tr('Показывать транскрипцию', 'Show transcription')}
          description={tr(
            'Русская транскрипция с ударением под словами на иврите',
            'Latin transcription with stress marks under Hebrew words',
          )}
          checked={s.showTranscription}
          onChange={(v) => void updateSettings({ showTranscription: v })}
        />
        <Toggle
          id="st-nikud"
          label={tr('Показывать огласовки (никуд)', 'Show vowel marks (nikud)')}
          description={tr(
            'Если они есть у слова. При проверке ответов огласовки всегда игнорируются.',
            'When the word has them. Vowel marks are always ignored when checking answers.',
          )}
          checked={s.showNikud}
          onChange={(v) => void updateSettings({ showNikud: v })}
        />
      </Section>

      <Section title={tr('Произношение', 'Pronunciation')} icon={<Volume2 size={18} />}>
        {speech.available ? (
          <p className="text-sm">
            {tr('Голос иврита:', 'Hebrew voice:')} <strong>{speech.voiceName}</strong>
          </p>
        ) : (
          <div
            className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
            role="note"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>
              {speech.supported
                ? tr(
                    'В этом браузере/системе не установлен голос для иврита (he-IL).',
                    'No Hebrew voice (he-IL) is installed in this browser/system.',
                  )
                : tr(
                    'Этот браузер не поддерживает синтез речи.',
                    'This browser does not support speech synthesis.',
                  )}{' '}
              {tr(
                'Упражнения на аудирование отключены — Hebrew90 намеренно не использует русский или английский голос вместо иврита. Установите голос иврита в настройках системы (macOS/iOS: «Устной контент» → голос Carmit; Windows: «Время и язык → Речь»; Android: Google TTS → иврит) или откройте приложение в Chrome/Edge.',
                'Listening exercises are turned off: Hebrew90 deliberately never uses a Russian or English voice in place of Hebrew. Install a Hebrew voice in your system settings (macOS/iOS: “Spoken Content” → Carmit voice; Windows: “Time & Language → Speech”; Android: Google TTS → Hebrew) or open the app in Chrome/Edge.',
              )}
            </span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <label className="label mb-0" htmlFor="st-rate">
            {tr('Скорость:', 'Speed:')} {s.speechRate.toFixed(2)}×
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
            {tr('Проверить:', 'Test:')} <He>שלום, מה נשמע?</He>
          </button>
        </div>
      </Section>

      <Section title={tr('Упражнения', 'Exercises')}>
        <div className="label">{tr('Вопросов в занятии', 'Questions per session')}</div>
        <Segmented
          label={tr('Вопросов в занятии', 'Questions per session')}
          value={s.exercise.questionsPerSession}
          onChange={(v) => ex({ questionsPerSession: v })}
          options={[8, 12, 16, 20].map((v) => ({ value: v, label: String(v) }))}
        />
        <Toggle
          id="st-listen"
          label={tr('Упражнения на аудирование', 'Listening exercises')}
          description={
            speech.available ? undefined : tr('Недоступно: нет голоса иврита', 'Unavailable: no Hebrew voice')
          }
          checked={s.exercise.enableListening}
          onChange={(v) => ex({ enableListening: v })}
        />
        <Toggle
          id="st-type"
          label={tr('Письменные ответы', 'Typed answers')}
          description={tr('Ввод слов и предложений с клавиатуры', 'Type words and sentences on the keyboard')}
          checked={s.exercise.enableTyping}
          onChange={(v) => ex({ enableTyping: v })}
        />
        <Toggle
          id="st-kb"
          label={tr('Экранная клавиатура иврита', 'On-screen Hebrew keyboard')}
          description={tr('Показывать по умолчанию', 'Show by default')}
          checked={s.exercise.showHebrewKeyboard}
          onChange={(v) => ex({ showHebrewKeyboard: v })}
        />
        <Toggle
          id="st-map"
          label={tr('Физическая клавиатура → иврит', 'Physical keyboard → Hebrew')}
          description={tr(
            'Печатать на иврите с любой раскладкой: клавиши переводятся по израильской раскладке',
            'Type Hebrew with any layout: keys are mapped to the Israeli layout',
          )}
          checked={s.exercise.mapPhysicalKeyboard}
          onChange={(v) => ex({ mapPhysicalKeyboard: v })}
        />
        <Toggle
          id="st-auto"
          label={tr('Автоматически озвучивать реплики в диалогах', 'Play dialogue lines aloud automatically')}
          checked={s.exercise.autoPlayAudio}
          onChange={(v) => ex({ autoPlayAudio: v })}
        />
      </Section>

      <SyncSection />

      <Section title={tr('Резервное копирование', 'Backup')} icon={<Database size={18} />}>
        <div
          className="flex items-start gap-2 rounded-2xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-100"
          role="note"
        >
          <HardDrive size={18} className="mt-0.5 shrink-0" />
          <span>
            {tr(
              'Все данные хранятся только в этом браузере (IndexedDB). Они могут быть удалены при очистке данных сайта, в приватном режиме или браузером при нехватке места. Без синхронизации через Gist (выше) данные между устройствами не переносятся. Регулярно сохраняйте резервную копию — чтобы перенести прогресс на другое устройство, экспортируйте копию здесь и импортируйте её там.',
              'All data is stored only in this browser (IndexedDB). It can be deleted when site data is cleared, in private mode, or by the browser when it runs low on space. Without Gist sync (above), data does not move between devices. Save a backup regularly: to move your progress to another device, export a backup here and import it there.',
            )}
            {persisted === false &&
              tr(
                ' Браузер пока не гарантирует постоянное хранение.',
                ' The browser does not yet guarantee persistent storage.',
              )}
          </span>
        </div>
        <p className="muted text-sm">
          {tr('Последняя копия:', 'Last backup:')}{' '}
          {lastBackup?.value ? formatDateTime(String(lastBackup.value)) : tr('ещё не создавалась', 'never')}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => void exportBackup()}>
            <Download size={18} /> {tr('Экспорт полной копии', 'Export full backup')}
          </button>
          <button className="btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={18} /> {tr('Восстановить из копии', 'Restore from backup')}
          </button>
          {persisted === false && navigator.storage?.persist && (
            <button
              className="btn-ghost"
              onClick={async () => {
                const ok = await navigator.storage.persist();
                setPersisted(ok);
                toast({
                  tone: ok ? 'success' : 'info',
                  title: ok
                    ? tr('Постоянное хранение включено', 'Persistent storage enabled')
                    : tr(
                        'Браузер отклонил запрос постоянного хранения',
                        'The browser declined the persistent storage request',
                      ),
                });
              }}
            >
              {tr('Запросить постоянное хранение', 'Request persistent storage')}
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
            <li className="font-semibold">{tr('Файл не прошёл проверку:', 'The file failed validation:')}</li>
            {backupErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={tr('Сброс', 'Reset')} icon={<AlertTriangle size={18} />}>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => setConfirm('progress')}>
            <RotateCcw size={18} /> {tr('Сбросить прогресс', 'Reset progress')}
          </button>
          <button className="btn-danger" onClick={() => setConfirm('all')}>
            <Trash2 size={18} /> {tr('Удалить все данные', 'Delete all data')}
          </button>
        </div>
      </Section>

      <p className="muted text-center text-xs">
        {tr(
          'Hebrew90 · бесплатно, без рекламы, без аналитики · работает офлайн',
          'Hebrew90 · free, no ads, no analytics · works offline',
        )}
      </p>

      <Modal
        open={!!pendingBackup}
        onClose={() => setPendingBackup(null)}
        title={tr('Восстановление из копии', 'Restore from backup')}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setPendingBackup(null)}>
              {tr('Отмена', 'Cancel')}
            </button>
            <button
              className={restoreMode === 'replace' ? 'btn-danger' : 'btn-primary'}
              onClick={() => setConfirm('restore')}
            >
              {tr('Восстановить', 'Restore')}
            </button>
          </>
        }
      >
        {pendingBackup &&
          (() => {
            const sum = backupSummary(pendingBackup);
            return (
              <div className="space-y-4 text-sm" data-testid="backup-preview">
                {getLang() === 'en' ? (
                  <p>
                    Backup from <strong>{formatDateTime(sum.exportedAt)}</strong>: {sum.words} words,{' '}
                    {sum.lessons} lessons, {sum.sessions} sessions, {sum.activeDays} active days, {sum.xp} XP.
                  </p>
                ) : (
                  <p>
                    Копия от <strong>{formatDateTime(sum.exportedAt)}</strong>: {sum.words} слов,{' '}
                    {sum.lessons} уроков, {sum.sessions} занятий, {sum.activeDays} дней активности, {sum.xp}{' '}
                    XP.
                  </p>
                )}
                <Segmented
                  label={tr('Режим восстановления', 'Restore mode')}
                  value={restoreMode}
                  onChange={setRestoreMode}
                  options={[
                    { value: 'merge', label: tr('Объединить', 'Merge') },
                    { value: 'replace', label: tr('Заменить всё', 'Replace all') },
                  ]}
                />
                <p className="muted">
                  {restoreMode === 'merge'
                    ? tr(
                        'Объединение добавит недостающие данные из копии и сохранит текущие. Для каждого слова останется самый свежий прогресс повторения.',
                        'Merging adds missing data from the backup and keeps your current data. Each word keeps its most recent review progress.',
                      )
                    : tr(
                        'Замена удалит все текущие данные на этом устройстве и заменит их данными из копии.',
                        'Replacing deletes all current data on this device and replaces it with the backup.',
                      )}
                </p>
              </div>
            );
          })()}
      </Modal>

      <ConfirmDialog
        open={confirm === 'restore'}
        danger={restoreMode === 'replace'}
        title={
          restoreMode === 'replace'
            ? tr('Заменить все данные?', 'Replace all data?')
            : tr('Объединить с копией?', 'Merge with the backup?')
        }
        confirmLabel={restoreMode === 'replace' ? tr('Заменить', 'Replace') : tr('Объединить', 'Merge')}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          if (!pendingBackup) return;
          try {
            await restoreBackup(pendingBackup, restoreMode);
            toast({ tone: 'success', title: tr('Данные восстановлены', 'Data restored') });
          } catch (e) {
            toast({
              tone: 'error',
              title: tr('Ошибка восстановления', 'Restore failed'),
              body: (e as Error).message,
            });
          }
          setConfirm(null);
          setPendingBackup(null);
        }}
      >
        {restoreMode === 'replace'
          ? tr(
              'Текущие данные будут удалены без возможности восстановления. Рекомендуем сначала экспортировать текущую копию.',
              'Your current data will be permanently deleted. We recommend exporting a backup first.',
            )
          : tr(
              'Данные из копии будут добавлены к текущим.',
              'Data from the backup will be added to your current data.',
            )}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'progress'}
        danger
        title={tr('Сбросить прогресс?', 'Reset progress?')}
        confirmLabel={tr('Сбросить', 'Reset')}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await resetProgress();
          setConfirm(null);
          toast({ tone: 'success', title: tr('Прогресс сброшен', 'Progress reset') });
        }}
      >
        {tr(
          'Будут удалены XP, серии, история ответов, интервалы повторения, достижения и прохождение уроков. Словарь, уроки и настройки останутся.',
          'XP, streaks, answer history, review intervals, achievements and lesson completion will be deleted. Vocabulary, lessons and settings will stay.',
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'all'}
        danger
        title={tr('Удалить все данные?', 'Delete all data?')}
        confirmLabel={tr('Удалить всё', 'Delete everything')}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          await resetAllData();
          setConfirm(null);
          toast({
            tone: 'success',
            title: tr('Все данные удалены', 'All data deleted'),
            body: tr('Встроенный урок 1 восстановлен.', 'Built-in lesson 1 has been restored.'),
          });
        }}
      >
        {tr(
          'Будут удалены все слова, импортированные уроки, прогресс и настройки. Действие необратимо. Встроенный урок 1 будет создан заново.',
          'All words, imported lessons, progress and settings will be deleted. This cannot be undone. Built-in lesson 1 will be recreated.',
        )}
      </ConfirmDialog>
    </div>
  );
}
