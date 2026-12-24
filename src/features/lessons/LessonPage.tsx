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
import { MASTERY_LABELS, masteryOf } from '@/services/srs';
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
    const lesson = await db.lessons.get(id);
    if (!lesson) return { lesson: null };
    const [words, reviews, progress] = await Promise.all([
      db.vocabulary.bulkGet(lesson.vocabularyIds),
      db.reviews.bulkGet(lesson.vocabularyIds),
      db.lessonProgress.get(id),
    ]);
    return { lesson, words, reviews, progress };
  }, [id]);

  if (!data) return null;
  if (!data.lesson) {
    return (
      <EmptyState
        icon={<BookText />}
        title="Урок не найден"
        action={
          <Link to="/path" className="btn-primary">
            К пути обучения
          </Link>
        }
      >
        Такого урока нет в базе. Импортируйте его на странице «Импорт уроков».
      </EmptyState>
    );
  }
  const { lesson, words = [], reviews = [], progress } = data;

  return (
    <div className="space-y-6">
      <Link to="/path" className="btn-ghost btn-sm -ms-3">
        <ArrowLeft size={16} /> Путь обучения
      </Link>
      <PageHeader title={`День ${lesson.day}: ${lesson.title}`} subtitle={lesson.description} />

      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm">
          {progress?.completedAt ? (
            <span>
              Пройден {progress.timesCompleted} раз · лучший результат{' '}
              <strong>{Math.round(progress.bestAccuracy * 100)}%</strong>
            </span>
          ) : progress ? (
            <span>Урок начат — пройдите его до конца, чтобы получить бонус за первое прохождение.</span>
          ) : (
            <span>
              {words.length} слов · {lesson.sentences.length} предложений · {lesson.exercises.length}{' '}
              упражнений · {lesson.dialogues.length} диалог(ов)
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/flashcards?source=lesson&lesson=${lesson.id}`} className="btn-secondary">
            <Layers size={18} /> Карточки
          </Link>
          <Link to={`/session/lesson/${lesson.id}`} className="btn-primary" data-testid="start-lesson">
            <PlayCircle size={18} /> {progress?.completedAt ? 'Пройти ещё раз' : 'Начать урок'}
          </Link>
        </div>
      </section>

      {lesson.grammar.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Грамматика</h2>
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
        <h2 className="mb-3 text-lg font-bold">Слова урока</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {words.map((w, i) =>
            w ? (
              <div key={w.id} className="card flex items-center gap-3 p-3">
                <SpeakButton text={w.hebrew} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{w.translation}</div>
                  <div className="muted text-xs">
                    {w.transcription} · {MASTERY_LABELS[masteryOf(reviews[i])]}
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
          <h2 className="mb-3 text-lg font-bold">Предложения для практики</h2>
          <div className="grid gap-2">
            {lesson.sentences.map((s) => (
              <Example key={s.id} e={s} showNikud={settings.showNikud} />
            ))}
          </div>
        </section>
      )}

      {lesson.dialogues.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Диалоги</h2>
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
            <Trash2 size={16} /> Удалить урок
          </button>
        </section>
      )}
      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Удалить урок?"
        confirmLabel="Удалить"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteLesson(lesson.id);
          toast({ tone: 'success', title: 'Урок удалён' });
          navigate('/path');
        }}
      >
        Урок «{lesson.title}» будет удалён. Слова останутся в словаре вместе с прогрессом повторения.
      </ConfirmDialog>
    </div>
  );
}
