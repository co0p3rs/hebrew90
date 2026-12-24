import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/ui';
import { db } from '@/db/database';
import { markLessonStarted } from '@/db/progress';
import { useSettings } from '@/hooks/useSettings';
import { useSpeech } from '@/hooks/useSpeech';
import { isDue, masteryOf, sortForReview } from '@/services/srs';
import type { Lesson, ReviewState, SessionKind, VocabularyItem } from '@/types';
import {
  buildLessonSession,
  buildWordSession,
  cloneForRetry,
  matchingQuestion,
  mcHebrewToRussian,
  mcRussianToHebrew,
  orderQuestions,
  writeHebrew,
} from './engine/generate';
import type { ChoiceQuestion, Question } from './engine/types';
import { ExerciseSession } from './ExerciseSession';

interface Loaded {
  words: VocabularyItem[];
  reviews: ReviewState[];
  lesson?: Lesson;
}

const REVIEW_LIMIT = 20;

export function SessionPage() {
  const { mode = 'review', id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const speech = useSpeech();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [run, setRun] = useState(0);
  const [kind, setKind] = useState<SessionKind>('review');

  // Load once per run (not live) so the session does not reshuffle while answering.
  const data = useLiveQuery(async (): Promise<Loaded> => {
    const [words, reviews, lesson] = await Promise.all([
      db.vocabulary.toArray(),
      db.reviews.toArray(),
      id ? db.lessons.get(id) : undefined,
    ]);
    return { words, reviews, lesson };
  }, [id, run]);

  // Questions are generated once per run; later live updates (e.g. review changes while answering) are ignored.
  const frozen = data;

  useEffect(() => {
    if (!frozen || !speech.ready || questions) return;
    const opts = {
      listeningAvailable: speech.available && settings.exercise.enableListening,
      typingEnabled: settings.exercise.enableTyping,
    };
    const reviewMap = new Map(frozen.reviews.map((r) => [r.wordId, r]));
    const count = settings.exercise.questionsPerSession;
    let qs: Question[] = [];
    if (mode === 'lesson' && frozen.lesson) {
      const l = frozen.lesson;
      const lessonWords = frozen.words.filter((w) => l.vocabularyIds.includes(w.id));
      qs = buildLessonSession(
        {
          words: lessonWords,
          reviews: reviewMap,
          allWords: frozen.words,
          sentences: l.sentences,
          authored: l.exercises,
          count: Math.max(count, 12),
        },
        opts,
      );
      setKind('lesson');
      void markLessonStarted(l.id);
    } else if (mode === 'review') {
      const now = new Date();
      const due = sortForReview(frozen.reviews.filter((r) => isDue(r, now)))
        .slice(0, REVIEW_LIMIT)
        .map((r) => frozen.words.find((w) => w.id === r.wordId))
        .filter((w): w is VocabularyItem => !!w);
      qs = buildWordSession(due, reviewMap, frozen.words, opts);
      setKind('review');
    } else if (mode === 'practice') {
      let words: VocabularyItem[] = [];
      const ids = params.get('words');
      const filter = params.get('filter');
      if (ids) {
        const set = new Set(ids.split(','));
        words = frozen.words.filter((w) => set.has(w.id));
      } else if (filter === 'favorites') {
        words = frozen.words.filter((w) => w.favorite);
      } else if (filter === 'weak') {
        words = [...frozen.words]
          .filter((w) => reviewMap.has(w.id))
          .sort((a, b) => {
            const ra = reviewMap.get(a.id) as ReviewState;
            const rb = reviewMap.get(b.id) as ReviewState;
            return (
              rb.incorrectCount - rb.correctCount - (ra.incorrectCount - ra.correctCount) ||
              ra.easeFactor - rb.easeFactor
            );
          })
          .slice(0, count);
      } else if (filter === 'new') {
        words = frozen.words.filter((w) => masteryOf(reviewMap.get(w.id)) === 'new').slice(0, count);
      } else {
        words = [...frozen.words].sort(() => Math.random() - 0.5).slice(0, count);
      }
      const selected = words.slice(0, 30);
      const practiceMode = params.get('mode');
      const pool = frozen.words;
      if (practiceMode === 'writing' && settings.exercise.enableTyping) {
        qs = orderQuestions(
          selected.map((w) => writeHebrew(w)),
          Math.random,
        );
      } else if (practiceMode === 'choice') {
        qs = orderQuestions(
          selected
            .map((w, i) =>
              i % 2 === 0 ? mcHebrewToRussian(w, pool, Math.random) : mcRussianToHebrew(w, pool, Math.random),
            )
            .filter((q): q is ChoiceQuestion => !!q),
          Math.random,
        );
      } else if (practiceMode === 'matching') {
        const rounds: Question[] = [];
        for (let i = 0; i < selected.length; i += 5) {
          const m = matchingQuestion(selected.slice(i, i + 5), Math.random);
          if (m) rounds.push(m);
        }
        qs = rounds;
      } else {
        qs = buildWordSession(selected, reviewMap, pool, opts);
      }
      setKind('practice');
    }
    setQuestions(qs);
  }, [frozen, speech.ready, speech.available, questions, mode, params, settings.exercise]);

  const exit = () => {
    if (mode === 'lesson' && id) navigate(`/lesson/${id}`);
    else if (mode === 'review') navigate('/review');
    else navigate(-1);
  };

  if (!questions) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center"
        role="status"
        aria-label="Подготовка занятия"
      >
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
      </div>
    );
  }

  if (mode === 'lesson' && !frozen?.lesson) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <EmptyState
          icon={<ArrowLeft />}
          title="Урок не найден"
          action={
            <Link className="btn-primary" to="/path">
              К пути обучения
            </Link>
          }
        >
          Возможно, урок был удалён. Импортируйте его снова на странице «Импорт уроков».
        </EmptyState>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <EmptyState
          icon={<ArrowLeft />}
          title={mode === 'review' ? 'Сейчас нечего повторять' : 'Нет слов для практики'}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link className="btn-secondary" to="/review">
                Назад
              </Link>
              {mode === 'review' && (
                <Link className="btn-primary" to="/session/practice?filter=weak">
                  Практика трудных слов
                </Link>
              )}
            </div>
          }
        >
          {mode === 'review'
            ? 'Все запланированные повторения выполнены. Новые слова появятся в повторении после первого урока, а изученные — когда подойдёт их интервал.'
            : 'Выберите слова в словаре или пройдите урок.'}
        </EmptyState>
      </div>
    );
  }

  const title =
    kind === 'lesson'
      ? `Урок ${frozen?.lesson?.day}: ${frozen?.lesson?.title}`
      : kind === 'review'
        ? 'Умное повторение'
        : kind === 'mistakes'
          ? 'Работа над ошибками'
          : 'Практика слов';

  return (
    <div className="px-4">
      <ExerciseSession
        key={run}
        kind={kind}
        lessonId={kind === 'lesson' ? id : undefined}
        title={title}
        questions={questions}
        onExit={exit}
        onPracticeMistakes={(qs) => {
          setKind('mistakes');
          setQuestions(cloneForRetry(qs));
          setRun((r) => r + 1);
        }}
        onRestart={
          kind === 'mistakes'
            ? undefined
            : () => {
                setQuestions(null);
                setRun((r) => r + 1);
              }
        }
      />
    </div>
  );
}
