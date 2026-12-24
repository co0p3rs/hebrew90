import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Download,
  Dumbbell,
  Layers,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFeedback } from '@/components/Feedback';
import { SpeakButton } from '@/components/SpeakButton';
import { ConfirmDialog, EmptyState, He, Mixed, Modal, PageHeader, Segmented, cn } from '@/components/ui';
import { db } from '@/db/database';
import {
  deleteWord,
  exportVocabulary,
  importWords,
  parseVocabularyImport,
  toggleFavorite,
  type VocabImportPreview,
} from '@/db/vocabulary';
import { useSettings } from '@/hooks/useSettings';
import type { WordDuplicatePolicy } from '@/services/lessonImport';
import { MASTERY_LABELS, MASTERY_ORDER, masteryOf } from '@/services/srs';
import type { MasteryLevel, ReviewState, VocabularyItem } from '@/types';
import { formatDateTime, formatRelativeDue, toDateKey } from '@/utils/date';
import { downloadJson, readFileAsText } from '@/utils/download';
import { normalizeHebrew } from '@/utils/hebrew';
import { normalizeRussian } from '@/utils/russian';
import { POS_LABELS, WordEditor } from './WordEditor';

const MASTERY_COLORS: Record<MasteryLevel, string> = {
  new: 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
  learning: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
  reviewing: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  known: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  mastered: 'bg-brand-100 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200',
};

function matches(w: VocabularyItem, q: string): boolean {
  if (!q) return true;
  const he = normalizeHebrew(q);
  const ru = normalizeRussian(q);
  return (
    (he !== '' && normalizeHebrew(w.hebrew).includes(he)) ||
    (ru !== '' &&
      (normalizeRussian(w.translation).includes(ru) ||
        normalizeRussian(w.transcription).includes(ru) ||
        w.acceptedTranslations.some((a) => normalizeRussian(a).includes(ru))))
  );
}

export function VocabularyPage() {
  const settings = useSettings();
  const navigate = useNavigate();
  const { toast } = useFeedback();
  const data = useLiveQuery(
    async () => ({
      words: await db.vocabulary.toArray(),
      reviews: await db.reviews.toArray(),
      lessons: await db.lessons.toArray(),
    }),
    [],
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [mastery, setMastery] = useState<'all' | MasteryLevel>('all');
  const [onlyFav, setOnlyFav] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<VocabularyItem | 'new' | null>(null);
  const [detail, setDetail] = useState<VocabularyItem | null>(null);
  const [deleting, setDeleting] = useState<VocabularyItem | null>(null);
  const [importPreview, setImportPreview] = useState<VocabImportPreview | null>(null);
  const [importPolicy, setImportPolicy] = useState<WordDuplicatePolicy>('merge');
  const fileRef = useRef<HTMLInputElement>(null);

  const reviewMap = useMemo(() => new Map((data?.reviews ?? []).map((r) => [r.wordId, r])), [data?.reviews]);
  const categories = useMemo(
    () => [...new Set((data?.words ?? []).map((w) => w.category))].sort((a, b) => a.localeCompare(b, 'ru')),
    [data?.words],
  );
  const filtered = useMemo(
    () =>
      (data?.words ?? [])
        .filter((w) => matches(w, query.trim()))
        .filter((w) => category === 'all' || w.category === category)
        .filter((w) => mastery === 'all' || masteryOf(reviewMap.get(w.id)) === mastery)
        .filter((w) => !onlyFav || w.favorite)
        .sort((a, b) => a.translation.localeCompare(b.translation, 'ru')),
    [data?.words, query, category, mastery, onlyFav, reviewMap],
  );

  if (!data) return null;

  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const selIds = [...selected].filter((id) => data.words.some((w) => w.id === id));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Словарь"
        subtitle={`${data.words.length} слов в личном словаре`}
        actions={
          <>
            <button className="btn-secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={18} /> Импорт
            </button>
            <button
              className="btn-secondary"
              onClick={async () =>
                downloadJson(
                  await exportVocabulary(selIds.length ? selIds : undefined),
                  `hebrew90-vocabulary-${toDateKey()}.json`,
                )
              }
            >
              <Download size={18} /> Экспорт{selIds.length ? ` (${selIds.length})` : ''}
            </button>
            <button className="btn-primary" onClick={() => setEditing('new')}>
              <Plus size={18} /> Добавить слово
            </button>
          </>
        }
      />
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) setImportPreview(parseVocabularyImport(await readFileAsText(f)));
        }}
      />

      <div className="card space-y-3 p-4">
        <div className="relative">
          <Search className="muted absolute start-3 top-1/2 -translate-y-1/2" size={18} aria-hidden />
          <input
            className="input ps-10"
            type="search"
            placeholder="Поиск: иврит, перевод или транскрипция"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Поиск по словарю"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input w-auto py-2 text-sm"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Категория"
          >
            <option value="all">Все категории</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="input w-auto py-2 text-sm"
            value={mastery}
            onChange={(e) => setMastery(e.target.value as 'all' | MasteryLevel)}
            aria-label="Уровень освоения"
          >
            <option value="all">Любой уровень</option>
            {MASTERY_ORDER.map((m) => (
              <option key={m} value={m}>
                {MASTERY_LABELS[m]}
              </option>
            ))}
          </select>
          <button
            className={cn(
              'btn-sm btn',
              onlyFav
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                : 'btn-secondary',
            )}
            aria-pressed={onlyFav}
            onClick={() => setOnlyFav((v) => !v)}
          >
            <Star size={16} /> Избранное
          </button>
        </div>
      </div>

      {selIds.length > 0 && (
        <div className="card sticky top-16 z-20 flex flex-wrap items-center gap-2 border-brand-300 p-3 lg:top-4">
          <span className="text-sm font-semibold">Выбрано: {selIds.length}</span>
          <button
            className="btn-primary btn-sm"
            onClick={() => navigate(`/session/practice?words=${selIds.join(',')}`)}
          >
            <Dumbbell size={16} /> Практиковать
          </button>
          <button
            className="btn-secondary btn-sm"
            onClick={() => navigate(`/session/practice?mode=choice&words=${selIds.join(',')}`)}
          >
            Выбор ответа
          </button>
          <button
            className="btn-secondary btn-sm"
            onClick={() => navigate(`/session/practice?mode=writing&words=${selIds.join(',')}`)}
          >
            Письмо
          </button>
          {selIds.length >= 3 && (
            <button
              className="btn-secondary btn-sm"
              onClick={() => navigate(`/session/practice?mode=matching&words=${selIds.join(',')}`)}
            >
              Пары
            </button>
          )}
          <button
            className="btn-secondary btn-sm"
            onClick={() => navigate(`/flashcards?source=words&ids=${selIds.join(',')}`)}
          >
            <Layers size={16} /> Карточки
          </button>
          <button className="btn-ghost btn-sm" onClick={() => setSelected(new Set())}>
            Снять выбор
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="Ничего не найдено">
          {data.words.length
            ? 'Измените поиск или фильтры.'
            : 'Словарь пуст. Добавьте слово или импортируйте урок.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-2" aria-label="Слова">
          {filtered.map((w) => {
            const r = reviewMap.get(w.id);
            const m = masteryOf(r);
            return (
              <li key={w.id} className="card flex items-center gap-3 p-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-brand-600"
                  checked={selected.has(w.id)}
                  onChange={() => toggleSel(w.id)}
                  aria-label={`Выбрать «${w.translation}»`}
                />
                <button className="min-w-0 flex-1 text-start" onClick={() => setDetail(w)}>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{w.translation}</span>
                    {settings.showTranscription && <span className="muted text-sm">{w.transcription}</span>}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-1.5">
                    <span className={cn('chip', MASTERY_COLORS[m])}>{MASTERY_LABELS[m]}</span>
                    <span className="chip bg-ink-50 text-ink-600 dark:bg-ink-850 dark:text-ink-300">
                      {w.category}
                    </span>
                  </div>
                </button>
                <He className="text-2xl">{settings.showNikud && w.hebrewNikud ? w.hebrewNikud : w.hebrew}</He>
                <SpeakButton text={w.hebrew} size="sm" />
                <button
                  className="btn-ghost btn-sm"
                  onClick={() => void toggleFavorite(w.id)}
                  aria-label={w.favorite ? 'Убрать из избранного' : 'В избранное'}
                  aria-pressed={w.favorite}
                >
                  <Star size={18} className={w.favorite ? 'fill-amber-400 text-amber-500' : ''} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <WordEditor
          key={editing === 'new' ? 'new' : editing.id}
          open
          word={editing === 'new' ? undefined : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(msg) => toast({ tone: 'success', title: msg })}
        />
      )}

      {detail && (
        <WordDetail
          word={data.words.find((w) => w.id === detail.id) ?? detail}
          review={reviewMap.get(detail.id)}
          lessons={data.lessons
            .filter((l) => (data.words.find((w) => w.id === detail.id) ?? detail).lessonIds.includes(l.id))
            .map((l) => ({ id: l.id, title: `День ${l.day}: ${l.title}` }))}
          onClose={() => setDetail(null)}
          onEdit={() => {
            setEditing(detail);
            setDetail(null);
          }}
          onDelete={() => {
            setDeleting(detail);
            setDetail(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        danger
        title="Удалить слово?"
        confirmLabel="Удалить"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteWord(deleting.id);
          toast({ tone: 'success', title: 'Слово удалено' });
          setDeleting(null);
        }}
      >
        Слово <He className="font-semibold">{deleting?.hebrew}</He> — «{deleting?.translation}» и его прогресс
        повторения будут удалены без возможности восстановления (кроме как из резервной копии).
      </ConfirmDialog>

      <Modal
        open={!!importPreview}
        onClose={() => setImportPreview(null)}
        title="Импорт слов"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setImportPreview(null)}>
              Отмена
            </button>
            <button
              className="btn-primary"
              disabled={!importPreview?.words.length}
              onClick={async () => {
                if (!importPreview) return;
                const r = await importWords(importPreview.words, importPolicy);
                toast({
                  tone: 'success',
                  title: 'Импорт завершён',
                  body: `Добавлено: ${r.added}, объединено: ${r.merged}, перезаписано: ${r.overwritten}, пропущено: ${r.skipped}`,
                });
                setImportPreview(null);
              }}
            >
              Импортировать {importPreview?.words.length ?? 0}
            </button>
          </>
        }
      >
        {importPreview && (
          <div className="space-y-3 text-sm">
            <p>
              Найдено слов: <strong>{importPreview.words.length}</strong>
            </p>
            {importPreview.errors.length > 0 && (
              <ul className="max-h-40 overflow-auto rounded-2xl bg-red-50 p-3 text-red-800 dark:bg-red-950/50 dark:text-red-200">
                {importPreview.errors.slice(0, 30).map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <div>
              <div className="label">Если слово уже есть (тот же id или тот же текст на иврите):</div>
              <Segmented
                label="Политика дубликатов"
                value={importPolicy}
                onChange={setImportPolicy}
                options={[
                  { value: 'merge', label: 'Объединить' },
                  { value: 'skip', label: 'Пропустить' },
                  { value: 'overwrite', label: 'Перезаписать' },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function WordDetail({
  word: w,
  review: r,
  lessons,
  onClose,
  onEdit,
  onDelete,
}: {
  word: VocabularyItem;
  review?: ReviewState;
  lessons: { id: string; title: string }[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const forms = w.forms
    ? (Object.entries(w.forms) as [string, { hebrew: string; transcription: string }][])
    : [];
  const formLabel: Record<string, string> = {
    masculine: 'м.р.',
    feminine: 'ж.р.',
    masculinePlural: 'мн.ч. м.р.',
    femininePlural: 'мн.ч. ж.р.',
    plural: 'мн.ч.',
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={w.translation}
      footer={
        <>
          <button className="btn-ghost text-red-600" onClick={onDelete}>
            <Trash2 size={16} /> Удалить
          </button>
          <button className="btn-secondary" onClick={onEdit}>
            <Pencil size={16} /> Редактировать
          </button>
          <Link className="btn-primary" to={`/session/practice?words=${w.id}`}>
            <Dumbbell size={16} /> Практика
          </Link>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink-50 p-4 dark:bg-ink-850">
          <div>
            <He className="block text-4xl font-bold">{w.hebrew}</He>
            {w.hebrewNikud && <He className="muted block text-2xl">{w.hebrewNikud}</He>}
            <div className="mt-1 text-base">{w.transcription}</div>
          </div>
          <SpeakButton text={w.hebrew} size="lg" />
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          <dt className="muted">Часть речи</dt>
          <dd>{POS_LABELS[w.partOfSpeech]}</dd>
          <dt className="muted">Категория</dt>
          <dd>{w.category}</dd>
          {w.acceptedTranslations.length > 0 && (
            <>
              <dt className="muted">Варианты перевода</dt>
              <dd>{w.acceptedTranslations.join(', ')}</dd>
            </>
          )}
          <dt className="muted">Уровень</dt>
          <dd>{MASTERY_LABELS[masteryOf(r)]}</dd>
          <dt className="muted">Верных / ошибок</dt>
          <dd>
            {r?.correctCount ?? 0} / {r?.incorrectCount ?? 0}
          </dd>
          <dt className="muted">Последнее повторение</dt>
          <dd>{formatDateTime(r?.lastReviewedAt)}</dd>
          <dt className="muted">Следующее повторение</dt>
          <dd>
            {r?.nextReviewAt
              ? `${formatDateTime(r.nextReviewAt)} (${formatRelativeDue(r.nextReviewAt)})`
              : 'после первого ответа'}
          </dd>
          {lessons.length > 0 && (
            <>
              <dt className="muted">Урок</dt>
              <dd>
                {lessons.map((l) => (
                  <Link
                    key={l.id}
                    className="block text-brand-700 underline dark:text-brand-300"
                    to={`/lesson/${l.id}`}
                  >
                    {l.title}
                  </Link>
                ))}
              </dd>
            </>
          )}
        </dl>
        {forms.length > 0 && (
          <div>
            <div className="mb-1 font-semibold">Формы</div>
            <div className="flex flex-wrap gap-2">
              {forms.map(([k, f]) => (
                <span key={k} className="chip bg-ink-100 dark:bg-ink-800">
                  {formLabel[k] ?? k}: <He className="text-base">{f.hebrew}</He> · {f.transcription}
                </span>
              ))}
            </div>
          </div>
        )}
        {w.notes && (
          <p className="rounded-2xl bg-amber-50 p-3 dark:bg-amber-950/30">
            <Mixed text={w.notes} />
          </p>
        )}
        {w.examples.length > 0 && (
          <div className="space-y-2">
            <div className="font-semibold">Примеры</div>
            {w.examples.map((e, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-2 rounded-2xl bg-ink-50 p-3 dark:bg-ink-850"
              >
                <div>
                  <He className="block text-lg">{e.hebrew}</He>
                  <div className="muted">{e.transcription}</div>
                  <div>{e.translation}</div>
                </div>
                <SpeakButton text={e.hebrew} size="sm" />
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
