import { useLiveQuery } from 'dexie-react-hooks';
import { Layers, RotateCw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useFeedback } from '@/components/Feedback';
import { SpeakButton } from '@/components/SpeakButton';
import { EmptyState, He, ProgressBar, cn } from '@/components/ui';
import { db } from '@/db/database';
import { completeSession, recordAnswer } from '@/db/progress';
import { useSettings } from '@/hooks/useSettings';
import { deepLoc, tr } from '@/i18n';
import { XP } from '@/services/gamification';
import { isDue, sortForReview, type Quality } from '@/services/srs';
import type { VocabularyItem } from '@/types';
import { shuffle, uid } from '@/utils/random';

const buttons = (): { label: string; quality: Quality; key: string; cls: string }[] => [
  {
    label: tr('Не знаю', 'Don’t know'),
    quality: 1,
    key: '1',
    cls: 'bg-red-100 text-red-800 hover:bg-red-200 dark:bg-red-950 dark:text-red-200',
  },
  {
    label: tr('Сложно', 'Hard'),
    quality: 3,
    key: '2',
    cls: 'bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-200',
  },
  {
    label: tr('Знаю', 'Know it'),
    quality: 4,
    key: '3',
    cls: 'bg-brand-100 text-brand-800 hover:bg-brand-200 dark:bg-brand-950 dark:text-brand-200',
  },
  {
    label: tr('Легко', 'Easy'),
    quality: 5,
    key: '4',
    cls: 'bg-sky-100 text-sky-800 hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-200',
  },
];

export function FlashcardsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const { celebrate, announceAchievements } = useFeedback();
  const source = params.get('source') ?? 'due';
  const sessionId = useMemo(() => uid('flash'), []);
  const startedAt = useMemo(() => new Date().toISOString(), []);
  const cardStart = useRef(Date.now());
  const [deck, setDeck] = useState<VocabularyItem[] | null>(null);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [stats, setStats] = useState({ known: 0, xp: 0 });
  const [done, setDone] = useState(false);

  const data = useLiveQuery(
    async () => ({ words: deepLoc(await db.vocabulary.toArray()), reviews: await db.reviews.toArray() }),
    [],
  );

  useEffect(() => {
    if (!data || deck) return;
    let words: VocabularyItem[];
    if (source === 'due') {
      const now = new Date();
      const ids = sortForReview(data.reviews.filter((r) => isDue(r, now))).map((r) => r.wordId);
      words = ids.map((id) => data.words.find((w) => w.id === id)).filter((w): w is VocabularyItem => !!w);
    } else if (source === 'favorites') words = shuffle(data.words.filter((w) => w.favorite));
    else if (source === 'lesson')
      words = shuffle(data.words.filter((w) => w.lessonIds.includes(params.get('lesson') ?? '')));
    else if (source === 'words') {
      const set = new Set((params.get('ids') ?? '').split(','));
      words = shuffle(data.words.filter((w) => set.has(w.id)));
    } else words = shuffle(data.words);
    setDeck(words.slice(0, 40));
  }, [data, deck, source, params]);

  const card = deck?.[i];

  const grade = useCallback(
    async (quality: Quality) => {
      if (!card || !flipped || done) return;
      const correct = quality >= 3;
      const xp = correct ? XP.flashcardKnown : XP.flashcardUnknown;
      await recordAnswer({
        sessionId,
        questionKey: `${card.id}:${i}`,
        exerciseType: 'flashcard',
        wordIds: [card.id],
        correct,
        xp,
        durationMs: Date.now() - cardStart.current,
        prompt: card.hebrew,
        userAnswer: buttons().find((b) => b.quality === quality)?.label ?? '',
        expectedAnswer: card.translation,
        grades: [{ wordId: card.id, quality }],
      });
      const nextStats = { known: stats.known + (correct ? 1 : 0), xp: stats.xp + xp };
      setStats(nextStats);
      if (deck && i + 1 >= deck.length) {
        setDone(true);
        const res = await completeSession({
          id: sessionId,
          kind: 'flashcards',
          startedAt,
          total: deck.length,
          correctFirstTry: nextStats.known,
          answerXp: nextStats.xp,
          durationSec: (Date.now() - Date.parse(startedAt)) / 1000,
        });
        celebrate();
        announceAchievements(res.unlocked);
      } else {
        setI((x) => x + 1);
        setFlipped(false);
        cardStart.current = Date.now();
      }
    },
    [card, flipped, done, sessionId, i, stats, deck, startedAt, celebrate, announceAchievements],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFlipped((f) => !f);
      }
      const b = buttons().find((x) => x.key === e.key);
      if (b && flipped) void grade(b.quality);
      if (e.key === 'Escape') navigate('/review');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipped, grade, done, navigate]);

  if (!deck)
    return (
      <div
        className="flex min-h-dvh items-center justify-center"
        role="status"
        aria-label={tr('Загрузка', 'Loading')}
      />
    );
  if (deck.length === 0) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <EmptyState
          icon={<Layers />}
          title={tr('Карточек нет', 'No flashcards')}
          action={
            <Link to="/review" className="btn-primary">
              {tr('Назад', 'Back')}
            </Link>
          }
        >
          {source === 'due'
            ? tr('Сейчас нет слов, которые пора повторить.', 'No words are due for review right now.')
            : tr('В выбранном наборе нет слов.', 'The selected set has no words.')}
        </EmptyState>
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto max-w-md space-y-4 p-6 text-center" data-testid="flashcards-done">
        <h1 className="text-2xl font-bold">{tr('Карточки пройдены!', 'Flashcards complete!')}</h1>
        <p className="muted">
          {tr(
            `Вы знали ${stats.known} из ${deck.length} · +${stats.xp} XP (+ бонус за занятие)`,
            `You knew ${stats.known} of ${deck.length} · +${stats.xp} XP (+ session bonus)`,
          )}
        </p>
        <div className="flex justify-center gap-2">
          <Link to="/review" className="btn-primary">
            {tr('Готово', 'Done')}
          </Link>
        </div>
      </div>
    );
  }

  if (!card) return null;
  const f = card.forms;
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 py-3">
      <div className="flex items-center gap-3">
        <Link to="/review" className="btn-ghost btn-sm" aria-label={tr('Выйти', 'Exit')}>
          <X size={20} />
        </Link>
        <ProgressBar
          value={i / deck.length}
          label={tr('Прогресс карточек', 'Flashcard progress')}
          className="flex-1"
        />
        <span className="muted text-sm">
          {i + 1}/{deck.length}
        </span>
      </div>

      <div className="flex flex-1 items-center py-6">
        <button
          type="button"
          onClick={() => setFlipped((x) => !x)}
          className="card relative flex min-h-80 w-full flex-col items-center justify-center gap-4 text-center transition hover:shadow-lg"
          aria-label={
            flipped ? tr('Показать лицевую сторону', 'Show front') : tr('Перевернуть карточку', 'Flip card')
          }
        >
          <He className="text-5xl font-bold sm:text-6xl">
            {settings.showNikud && card.hebrewNikud ? card.hebrewNikud : card.hebrew}
          </He>
          {!flipped && (
            <span className="muted flex items-center gap-1 text-sm">
              <RotateCw size={14} />{' '}
              {tr('Нажмите или пробел, чтобы перевернуть', 'Tap or press Space to flip')}
            </span>
          )}
          {flipped && (
            <div className="w-full animate-pop-in space-y-3">
              <div className="text-2xl font-semibold">{card.translation}</div>
              <div className="muted text-lg">{card.transcription}</div>
              {f?.masculine && f.feminine && (
                <div className="flex justify-center gap-3 text-sm">
                  <span className="chip bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">
                    {tr('м.р.', 'm.')} <He>{f.masculine.hebrew}</He> · {f.masculine.transcription}
                  </span>
                  <span className="chip bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-200">
                    {tr('ж.р.', 'f.')} <He>{f.feminine.hebrew}</He> · {f.feminine.transcription}
                  </span>
                </div>
              )}
              {card.examples[0] && (
                <div className="rounded-2xl bg-ink-50 p-3 text-sm dark:bg-ink-850">
                  <He className="block text-lg">{card.examples[0].hebrew}</He>
                  <div className="muted">{card.examples[0].transcription}</div>
                  <div>{card.examples[0].translation}</div>
                </div>
              )}
            </div>
          )}
          <span className="absolute end-3 top-3">
            <SpeakButton text={card.hebrew} size="sm" />
          </span>
        </button>
      </div>

      <div className="safe-bottom grid grid-cols-4 gap-2 pb-4">
        {buttons().map((b) => (
          <button
            key={b.label}
            disabled={!flipped}
            onClick={() => void grade(b.quality)}
            className={cn('btn flex-col gap-0.5 px-2', b.cls)}
          >
            {b.label}
            <span className="text-[10px] opacity-60">{b.key}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
