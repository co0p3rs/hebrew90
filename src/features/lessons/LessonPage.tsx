import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, BookText, ChevronDown, Layers, MessagesSquare, PlayCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFeedback } from '@/components/Feedback';
import { SpeakButton } from '@/components/SpeakButton';
import { ConfirmDialog, EmptyState, He, Mixed, PageHeader } from '@/components/ui';
import { db } from '@/db/database';
import { deleteLesson } from '@/db/lessons';
import { useSettings } from '@/hooks/useSettings';
import { deepLoc, getLang, hasEnglish, tr, trPlural } from '@/i18n';
import { masteryLabel, masteryOf } from '@/services/srs';
import type { ExampleSentence } from '@/types';

function Example({ e, showNikud }: { e: ExampleSentence; showNikud: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl bg-ink-50 p-3 dark:bg-ink-850">
      <div className="min-w-0">
        <He className="block text-xl">{showNikud && e.hebrewNikud ? e.hebrewNikud : e.hebrew}</He>
        <div className="muted text-sm">{e.transcription}</div>
        <div className="text-sm">{e.translation}</div>
      </div>
      <SpeakButton text={e.hebrew} size="sm" />
    </div>
  );
}

export function LessonPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const { toast } = useFeedback();
  const [openGrammar, setOpenGrammar] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const data = useLiveQuery(async () => {
    const raw = await db.lessons.get(id);
    if (!raw) return { lesson: null };
    const lesson = deepLoc(raw);
    const [words, reviews, progress] = await Promise.all([
      db.vocabulary.bulkGet(lesson.vocabularyIds),
      db.reviews.bulkGet(lesson.vocabularyIds),
      db.lessonProgress.get(id),
    ]);
    return { lesson, words: deepLoc(words), reviews, progress };
  }, [id]);

  if (!data) return null;
  if (!data.lesson) {
    return (
      <EmptyState
        icon={<BookText />}
        title={tr('Урок не найден', 'Lesson not found')}
        action={
          <Link to="/path" className="btn-primary">
            {tr('К пути обучения', 'Back to the learning path')}
          </Link>
        }
      >
        {tr(
          'Такого урока нет в базе. Импортируйте его на странице «Импорт уроков».',
          'This lesson isn’t in the database. Import it on the “Import lessons” page.',
        )}
      </EmptyState>
    );
  }
  const { lesson, words = [], reviews = [], progress } = data;

  return (
    <div className="space-y-6">
      <Link to="/path" className="btn-ghost btn-sm -ms-3">
        <ArrowLeft size={16} /> {tr('Путь обучения', 'Learning path')}
      </Link>
      <PageHeader
        title={`${tr('День', 'Day')} ${lesson.day}: ${lesson.title}`}
        subtitle={lesson.description}
      />
      {getLang() === 'en' && !hasEnglish(lesson) && (
        <p className="rounded-2xl bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          This lesson doesn’t have an English translation yet — Russian text is shown.
        </p>
      )}

      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm">
          {progress?.completedAt ? (
            <span>
              {tr(
                `Пройден ${progress.timesCompleted} раз · лучший результат`,
                `Completed ${progress.timesCompleted} ${trPlural(progress.timesCompleted, ['', '', ''], ['time', 'times'])} · best score`,
              )}{' '}
              <strong>{Math.round(progress.bestAccuracy * 100)}%</strong>
            </span>
          ) : progress ? (
            <span>
              {tr(
                'Урок начат — пройдите его до конца, чтобы получить бонус за первое прохождение.',
                'Lesson started — finish it to earn the first-completion bonus.',
              )}
            </span>
          ) : (
            <span>
              {tr(
                `${words.length} слов · ${lesson.sentences.length} предложений · ${lesson.exercises.length} упражнений · ${lesson.dialogues.length} диалог(ов)`,
                `${words.length} ${trPlural(words.length, ['', '', ''], ['word', 'words'])} · ${lesson.sentences.length} ${trPlural(lesson.sentences.length, ['', '', ''], ['sentence', 'sentences'])} · ${lesson.exercises.length} ${trPlural(lesson.exercises.length, ['', '', ''], ['exercise', 'exercises'])} · ${lesson.dialogues.length} ${trPlural(lesson.dialogues.length, ['', '', ''], ['dialogue', 'dialogues'])}`,
              )}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/flashcards?source=lesson&lesson=${lesson.id}`} className="btn-secondary">
            <Layers size={18} /> {tr('Карточки', 'Flashcards')}
          </Link>
          <Link to={`/session/lesson/${lesson.id}`} className="btn-primary" data-testid="start-lesson">
            <PlayCircle size={18} />{' '}
            {progress?.completedAt ? tr('Пройти ещё раз', 'Do it again') : tr('Начать урок', 'Start lesson')}
          </Link>
        </div>
      </section>

      {lesson.grammar.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{tr('Грамматика', 'Grammar')}</h2>
          {lesson.grammar.map((g) => {
            const open = openGrammar === g.id;
            return (
              <div key={g.id} className="card p-0">
                <button
                  className="flex w-full items-center justify-between gap-3 p-4 text-start font-semibold"
                  aria-expanded={open}
                  onClick={() => setOpenGrammar(open ? null : g.id)}
                >
                  <Mixed text={g.title} />
                  <ChevronDown className={`shrink-0 transition ${open ? 'rotate-180' : ''}`} size={18} />
                </button>
                {open && (
                  <div className="space-y-3 px-4 pb-4">
                    {g.explanation.split('\n').map((p, i) => (
                      <p key={i} className="text-sm leading-relaxed">
                        <Mixed text={p} hebrewClassName="text-base font-semibold" />
                      </p>
                    ))}
                    {g.examples.map((e, i) => (
                      <Example key={i} e={e} showNikud={settings.showNikud} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">{tr('Слова урока', 'Lesson words')}</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {words.map((w, i) =>
            w ? (
              <div key={w.id} className="card flex items-center gap-3 p-3">
                <SpeakButton text={w.hebrew} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{w.translation}</div>
                  <div className="muted text-xs">
                    {w.transcription} · {masteryLabel(masteryOf(reviews[i]))}
                  </div>
                </div>
                <He className="text-2xl">{settings.showNikud && w.hebrewNikud ? w.hebrewNikud : w.hebrew}</He>
              </div>
            ) : null,
          )}
        </div>
      </section>

      {lesson.sentences.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{tr('Предложения для практики', 'Practice sentences')}</h2>
          <div className="grid gap-2">
            {lesson.sentences.map((s) => (
              <Example key={s.id} e={s} showNikud={settings.showNikud} />
            ))}
          </div>
        </section>
      )}

      {lesson.dialogues.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{tr('Диалоги', 'Dialogues')}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {lesson.dialogues.map((d) => (
              <Link
                key={d.id}
                to={`/conversations/${d.id}`}
                className="card flex items-center gap-3 p-4 transition hover:border-brand-300"
              >
                <MessagesSquare className="text-brand-600" />
                <div>
                  <div className="font-semibold">{d.title}</div>
                  <div className="muted text-xs">{d.description}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {lesson.source === 'import' && (
        <section className="pt-4">
          <button className="btn-ghost btn-sm text-red-600" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} /> {tr('Удалить урок', 'Delete lesson')}
          </button>
        </section>
      )}
      <ConfirmDialog
        open={confirmDelete}
        danger
        title={tr('Удалить урок?', 'Delete lesson?')}
        confirmLabel={tr('Удалить', 'Delete')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteLesson(lesson.id);
          toast({ tone: 'success', title: tr('Урок удалён', 'Lesson deleted') });
          navigate('/path');
        }}
      >
        {tr(
          `Урок «${lesson.title}» будет удалён. Слова останутся в словаре вместе с прогрессом повторения.`,
          `The lesson “${lesson.title}” will be deleted. Its words stay in your vocabulary along with their review progress.`,
        )}
      </ConfirmDialog>
    </div>
  );
}
