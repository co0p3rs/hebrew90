import { AlertCircle, CheckCircle2, Download, FileJson, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFeedback } from '@/components/Feedback';
import { He, PageHeader, Segmented } from '@/components/ui';
import { applyLessonImport, buildImportPlan } from '@/db/lessons';
import type { ImportPlan, LessonDuplicatePolicy, WordDuplicatePolicy } from '@/services/lessonImport';
import { parseLessonJson, type LessonFile, type ValidationIssue } from '@/services/lessonSchema';
import { readFileAsText } from '@/utils/download';
import { deepLoc, getLang, loc, tr } from '@/i18n';

const EXAMPLE_URL = `${import.meta.env.BASE_URL}examples/lesson-001.json`;
const TEMPLATE_URL = `${import.meta.env.BASE_URL}examples/lesson-template.json`;

export function ImportPage() {
  const { toast, celebrate } = useFeedback();
  const [raw, setRaw] = useState('');
  const [issues, setIssues] = useState<ValidationIssue[] | null>(null);
  const [file, setFile] = useState<LessonFile | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [wordPolicy, setWordPolicy] = useState<WordDuplicatePolicy>('merge');
  const [lessonPolicy, setLessonPolicy] = useState<LessonDuplicatePolicy>('replace');
  const [done, setDone] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const validate = async (text: string) => {
    setDone(null);
    setPlan(null);
    setFile(null);
    const res = parseLessonJson(text);
    if (!res.ok) {
      setIssues(res.issues);
      return;
    }
    setIssues([]);
    setFile(res.data);
    setPlan(await buildImportPlan(res.data));
  };

  const doImport = async () => {
    if (!file) return;
    try {
      const r = await applyLessonImport(file, wordPolicy, lessonPolicy);
      if (r.lessonStatus === 'skipped') {
        setDone(
          tr(
            'Урок уже существует — импорт пропущен, ничего не изменено.',
            'The lesson already exists — import skipped, nothing changed.',
          ),
        );
        return;
      }
      const title = loc(file.lesson).title;
      setDone(
        tr(
          `Урок «${title}» ${r.lessonStatus === 'created' ? 'добавлен' : 'обновлён'}. Новых слов: ${r.added}, объединено: ${r.merged}, перезаписано: ${r.overwritten}, без изменений: ${r.skipped}.`,
          `Lesson “${title}” ${r.lessonStatus === 'created' ? 'added' : 'updated'}. New words: ${r.added}, merged: ${r.merged}, overwritten: ${r.overwritten}, unchanged: ${r.skipped}.`,
        ),
      );
      toast({ tone: 'success', title: tr('Урок импортирован', 'Lesson imported') });
      celebrate();
      setPlan(null);
      setFile(null);
      setRaw('');
    } catch (e) {
      toast({ tone: 'error', title: tr('Ошибка импорта', 'Import failed'), body: (e as Error).message });
    }
  };

  const changed = plan?.conflicts.filter((c) => !c.identical) ?? [];
  // Preview shows the content in the active language (English overrides applied when English is on).
  const view = file ? deepLoc(file) : null;
  const isEn = getLang() === 'en';

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr('Импорт уроков', 'Import lessons')}
        subtitle={tr(
          'Добавляйте новые уроки в формате JSON (например, созданные в ChatGPT). Всё обрабатывается локально, без сервера.',
          'Add new lessons in JSON format (for example, made with ChatGPT). Everything is processed locally, with no server.',
        )}
        actions={
          <>
            <a className="btn-secondary" href={TEMPLATE_URL} download="lesson-template.json">
              <Download size={18} /> {tr('Шаблон', 'Template')}
            </a>
            <a className="btn-secondary" href={EXAMPLE_URL} download="lesson-001.json">
              <Download size={18} /> {tr('Пример (урок 1)', 'Example (lesson 1)')}
            </a>
          </>
        }
      />

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary" onClick={() => fileRef.current?.click()}>
            <Upload size={18} /> {tr('Выбрать JSON-файл', 'Choose a JSON file')}
          </button>
          <span className="muted text-sm">{tr('или вставьте JSON ниже', 'or paste JSON below')}</span>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            data-testid="lesson-file-input"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const text = await readFileAsText(f);
              setRaw(text);
              await validate(text);
            }}
          />
        </div>
        <label className="label" htmlFor="lesson-json">
          {tr('JSON урока', 'Lesson JSON')}
        </label>
        <textarea
          id="lesson-json"
          className="input min-h-56 font-mono text-xs"
          spellCheck={false}
          dir="ltr"
          placeholder='{ "schemaVersion": 1, "lesson": { ... } }'
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
        />
        <button className="btn-secondary" onClick={() => void validate(raw)} disabled={!raw.trim()}>
          <FileJson size={18} /> {tr('Проверить', 'Validate')}
        </button>
      </section>

      {done && (
        <div className="card flex items-start gap-3 border-brand-300" role="status">
          <CheckCircle2 className="shrink-0 text-brand-600" />
          <div className="space-y-2 text-sm">
            <p>{done}</p>
            <Link to="/path" className="btn-primary btn-sm">
              {tr('К пути обучения', 'Go to learning path')}
            </Link>
          </div>
        </div>
      )}

      {issues && issues.length > 0 && (
        <section className="card border-red-300" role="alert">
          <h2 className="mb-2 flex items-center gap-2 font-bold text-red-700 dark:text-red-300">
            <AlertCircle size={18} /> {tr('Найдены ошибки', 'Errors found')} ({issues.length})
          </h2>
          <ul className="max-h-72 space-y-1 overflow-auto text-sm">
            {issues.slice(0, 50).map((i, k) => (
              <li key={k}>
                <code className="rounded bg-ink-100 px-1 dark:bg-ink-800">{i.path}</code> — {i.message}
              </li>
            ))}
          </ul>
          <p className="muted mt-2 text-xs">
            {tr(
              'Формат описан в docs/LESSON_FORMAT.md. Скачайте шаблон выше, чтобы увидеть правильную структуру.',
              'The format is described in docs/LESSON_FORMAT.md. Download the template above to see the correct structure.',
            )}
          </p>
        </section>
      )}

      {view && plan && (
        <section className="card space-y-4" data-testid="import-preview">
          <div>
            <h2 className="text-lg font-bold">
              {tr('Предпросмотр: День', 'Preview: Day')} {view.lesson.day} — {view.lesson.title}
            </h2>
            <p className="muted text-sm">{view.lesson.description}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
            {[
              [tr('Слов', 'Words'), view.lesson.vocabulary.length],
              [tr('Предложений', 'Sentences'), view.lesson.sentences.length],
              [tr('Упражнений', 'Exercises'), view.lesson.exercises.length],
              [tr('Грамматика', 'Grammar'), view.lesson.grammar.length],
              [tr('Диалогов', 'Dialogues'), view.lesson.dialogues.length],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-2xl bg-ink-50 p-3 text-center dark:bg-ink-850">
                <div className="text-xl font-bold">{v}</div>
                <div className="muted text-xs">{k}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1 text-sm">
            <p>
              {tr('Новых слов:', 'New words:')} <strong>{plan.newWords.length}</strong>
            </p>
            <p>
              {tr('Уже есть в словаре:', 'Already in vocabulary:')} <strong>{plan.conflicts.length}</strong>{' '}
              {tr('(из них с отличиями:', '(with differences:')} {changed.length})
            </p>
          </div>

          {plan.existingLesson && (
            <div className="rounded-2xl bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
              <p className="mb-2 font-semibold">
                {isEn
                  ? `A lesson with id “${plan.lesson.id}” already exists (“${loc(plan.existingLesson).title}”).`
                  : `Урок с id «${plan.lesson.id}» уже существует («${plan.existingLesson.title}»).`}
              </p>
              <Segmented
                label={tr('Дубликат урока', 'Duplicate lesson')}
                value={lessonPolicy}
                onChange={setLessonPolicy}
                options={[
                  { value: 'replace', label: tr('Обновить урок', 'Update lesson') },
                  { value: 'skip', label: tr('Пропустить импорт', 'Skip import') },
                ]}
              />
              <p className="muted mt-2 text-xs">
                {tr(
                  'Прогресс прохождения урока и повторения слов сохраняется в любом случае.',
                  'Lesson progress and word review progress are kept either way.',
                )}
              </p>
            </div>
          )}

          {plan.conflicts.length > 0 && (
            <div className="space-y-2">
              <div className="label">
                {tr('Слова, которые уже есть в словаре:', 'Words already in your vocabulary:')}
              </div>
              <Segmented
                label={tr('Дубликаты слов', 'Duplicate words')}
                value={wordPolicy}
                onChange={setWordPolicy}
                options={[
                  { value: 'merge', label: tr('Объединить', 'Merge') },
                  { value: 'skip', label: tr('Пропустить', 'Skip') },
                  { value: 'overwrite', label: tr('Перезаписать', 'Overwrite') },
                ]}
              />
              <p className="muted text-xs">
                {tr(
                  'Объединить — оставить ваши данные и добавить новые варианты перевода, примеры и формы. Пропустить — не менять слово, только связать его с уроком. Перезаписать — заменить содержимое версией из файла (избранное и прогресс сохранятся).',
                  'Merge — keep your data and add new translations, examples and forms. Skip — leave the word unchanged and only link it to the lesson. Overwrite — replace the content with the version from the file (favourites and progress are kept).',
                )}
              </p>
              {changed.length > 0 && (
                <ul className="max-h-48 divide-y divide-ink-100 overflow-auto rounded-2xl border border-ink-100 text-sm dark:divide-ink-800 dark:border-ink-800">
                  {changed.map((c) => (
                    <li key={c.incoming.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span>
                        {loc(c.existing).translation} → {loc(c.incoming).translation}{' '}
                        <span className="muted text-xs">
                          ({c.reason === 'id' ? tr('тот же id', 'same id') : tr('тот же текст', 'same text')})
                        </span>
                      </span>
                      <He className="text-lg">{c.incoming.hebrew}</He>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {view.lesson.vocabulary.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold">{tr('Список слов', 'Word list')}</summary>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {view.lesson.vocabulary.map((v) => (
                  <li
                    key={v.id}
                    className="flex justify-between gap-2 rounded-xl bg-ink-50 px-3 py-1.5 dark:bg-ink-850"
                  >
                    <span>
                      {v.translation} <span className="muted">· {v.transcription}</span>
                    </span>
                    <He>{v.hebrew}</He>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <button
            className="btn-primary w-full sm:w-auto"
            onClick={() => void doImport()}
            data-testid="confirm-import"
          >
            <Upload size={18} /> {tr('Импортировать урок', 'Import lesson')}
          </button>
        </section>
      )}

      <section className="card space-y-2 text-sm">
        <h2 className="font-bold">
          {tr('Как получать новые уроки из ChatGPT', 'How to get new lessons from ChatGPT')}
        </h2>
        <ol className="list-decimal space-y-1 ps-5">
          <li>
            {tr(
              'Скачайте шаблон и пример урока (кнопки вверху).',
              'Download the template and the example lesson (buttons above).',
            )}
          </li>
          <li>
            {tr(
              'Попросите ChatGPT: «Создай урок для Hebrew90 на тему … строго по этой JSON-схеме» и приложите шаблон.',
              'Ask ChatGPT: “Create a Hebrew90 lesson on … strictly following this JSON schema” and attach the template.',
            )}
          </li>
          <li>
            {tr(
              'Вставьте ответ сюда, нажмите «Проверить» и исправьте ошибки, если они есть.',
              'Paste the answer here, click “Validate” and fix any errors.',
            )}
          </li>
          <li>
            {tr(
              'Проверьте предпросмотр и нажмите «Импортировать урок».',
              'Check the preview and click “Import lesson”.',
            )}
          </li>
        </ol>
        <p className="muted">
          {tr(
            'Подробная инструкция и готовый промпт — в docs/LESSON_FORMAT.md.',
            'Detailed instructions and a ready-made prompt are in docs/LESSON_FORMAT.md.',
          )}
        </p>
      </section>
    </div>
  );
}
