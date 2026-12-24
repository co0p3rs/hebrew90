import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  PenLine,
  RotateCw,
  Table2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { SpeakButton } from '@/components/SpeakButton';
import { He, Mixed, Modal, PageHeader, ProgressBar, Segmented, cn } from '@/components/ui';
import { getLetters, type HebrewLetter } from '@/data/alphabet';
import { db } from '@/db/database';
import { LETTER_MASTERY_THRESHOLD } from '@/db/stats';
import { useCursiveFont } from '@/hooks/useCursiveFont';
import { tr } from '@/i18n';
import { ExerciseSession } from '../exercises/ExerciseSession';
import { cloneForRetry } from '../exercises/engine/generate';
import type { Question } from '../exercises/engine/types';
import { HandwritingCanvas } from './HandwritingCanvas';
import { buildLetterQuiz, type LetterQuizMode } from './quiz';

type Tab = 'table' | 'cards' | 'quiz' | 'write';

function CursiveNotice() {
  return (
    <div
      className="flex items-start gap-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
      role="note"
    >
      <AlertTriangle className="mt-0.5 shrink-0" size={18} />
      <span>
        {tr(
          'Рукописный (курсивный) шрифт иврита не установлен в этой сборке. Чтобы не показывать неточные формы букв, рукописные образцы и упражнения «печатная ↔ рукописная» отключены. Как добавить свободный рукописный шрифт — см.',
          'The Hebrew handwriting (cursive) font is not installed in this build. To avoid showing inaccurate letter shapes, handwritten samples and “print ↔ handwritten” exercises are disabled. To add a free handwriting font, see',
        )}{' '}
        <code>docs/HANDWRITING.md</code>.
      </span>
    </div>
  );
}

function LetterDetail({ l, cursive, onClose }: { l: HebrewLetter; cursive: boolean; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={`${l.name} — ${l.nameHebrew}`}>
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-ink-50 p-4 text-center dark:bg-ink-850">
            <He className="block text-8xl">{l.letter}</He>
            <div className="muted mt-1 text-xs">{tr('печатная', 'printed')}</div>
          </div>
          <div className="rounded-2xl bg-ink-50 p-4 text-center dark:bg-ink-850">
            {cursive ? (
              <He className="block font-cursive text-8xl">{l.letter}</He>
            ) : (
              <div className="muted flex h-full items-center justify-center text-xs">
                {tr('рукописный шрифт не установлен', 'handwriting font not installed')}
              </div>
            )}
            {cursive && <div className="muted mt-1 text-xs">{tr('рукописная', 'handwritten')}</div>}
          </div>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="muted">{tr('Звуки', 'Sounds')}</dt>
          <dd>{l.sounds.join(', ')}</dd>
          <dt className="muted">{tr('Произношение', 'Pronunciation')}</dt>
          <dd>
            <Mixed text={l.pronunciation} />
          </dd>
          {l.finalForm && (
            <>
              <dt className="muted">{tr('Конечная форма', 'Final form')}</dt>
              <dd>
                <He className="text-2xl">{l.finalForm}</He>
              </dd>
            </>
          )}
          {l.baseLetter && (
            <>
              <dt className="muted">{tr('Обычная форма', 'Regular form')}</dt>
              <dd>
                <He className="text-2xl">{l.baseLetter}</He>
              </dd>
            </>
          )}
        </dl>
        <div className="flex items-center justify-between rounded-2xl bg-brand-50 p-3 dark:bg-brand-950/40">
          <div>
            <He className="text-2xl">{l.example.hebrew}</He>
            <div>
              {l.example.transcription} — {l.example.translation}
            </div>
          </div>
          <SpeakButton text={l.example.hebrew} />
        </div>
      </div>
    </Modal>
  );
}

export function AlphabetPage() {
  const cursiveStatus = useCursiveFont();
  const cursive = cursiveStatus === 'available';
  const stats = useLiveQuery(() => db.letterStats.toArray(), []);
  const LETTERS = useMemo(() => getLetters(), []);
  const [tab, setTab] = useState<Tab>('table');
  const [detail, setDetail] = useState<HebrewLetter | null>(null);
  const [card, setCard] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [writeLetter, setWriteLetter] = useState<HebrewLetter>(() => getLetters()[0] as HebrewLetter);
  const [guide, setGuide] = useState<'none' | 'print' | 'cursive'>('print');
  const [quiz, setQuiz] = useState<{ qs: Question[]; key: number } | null>(null);

  const statMap = new Map((stats ?? []).map((s) => [s.letter, s]));
  const mastered = LETTERS.filter(
    (l) => (statMap.get(l.letter)?.correct ?? 0) >= LETTER_MASTERY_THRESHOLD,
  ).length;

  const startQuiz = (modes: LetterQuizMode[]) => setQuiz({ qs: buildLetterQuiz(modes, 12), key: Date.now() });

  if (quiz) {
    return (
      <ExerciseSession
        key={quiz.key}
        kind="alphabet"
        title={tr('Тренировка алфавита', 'Alphabet practice')}
        questions={quiz.qs}
        onExit={() => setQuiz(null)}
        onPracticeMistakes={(qs) => setQuiz({ qs: cloneForRetry(qs), key: Date.now() })}
      />
    );
  }

  const current = LETTERS[card] as HebrewLetter;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr('Алфавит', 'Alphabet')}
        subtitle={tr(
          '22 буквы и 5 конечных форм. Иврит пишется справа налево.',
          '22 letters and 5 final forms. Hebrew is written right to left.',
        )}
      />
      <div className="card p-4">
        <div className="mb-2 flex justify-between text-sm">
          <span className="font-semibold">{tr('Освоено букв', 'Letters mastered')}</span>
          <span>
            {mastered} / {LETTERS.length}
          </span>
        </div>
        <ProgressBar value={mastered / LETTERS.length} label={tr('Освоение алфавита', 'Alphabet mastery')} />
        <p className="muted mt-2 text-xs">
          {tr(
            `Буква считается освоенной после ${LETTER_MASTERY_THRESHOLD} правильных ответов в тренировке.`,
            `A letter counts as mastered after ${LETTER_MASTERY_THRESHOLD} correct answers in practice.`,
          )}
        </p>
      </div>

      <div className="overflow-x-auto">
        <Segmented
          label={tr('Раздел алфавита', 'Alphabet section')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'table', label: tr('Таблица', 'Table') },
            { value: 'cards', label: tr('Карточки', 'Cards') },
            { value: 'quiz', label: tr('Тренировка', 'Practice') },
            { value: 'write', label: tr('Пропись', 'Writing') },
          ]}
        />
      </div>

      {cursiveStatus === 'missing' && <CursiveNotice />}

      {tab === 'table' && (
        <div dir="rtl" className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
          {LETTERS.map((l) => {
            const s = statMap.get(l.letter);
            const done = (s?.correct ?? 0) >= LETTER_MASTERY_THRESHOLD;
            return (
              <button
                key={l.id}
                onClick={() => setDetail(l)}
                className={cn(
                  'card flex flex-col items-center gap-1 p-3 transition hover:-translate-y-0.5 hover:border-brand-300',
                  l.isFinal && 'bg-ink-50 dark:bg-ink-850',
                  done && 'border-brand-300 dark:border-brand-800',
                )}
                aria-label={`${l.name}${done ? tr(', освоена', ', mastered') : ''}`}
              >
                <He className="text-5xl">{l.letter}</He>
                {cursive && (
                  <He className="font-cursive pb-3 text-4xl leading-none text-brand-700 dark:text-brand-300">
                    {l.letter}
                  </He>
                )}
                <span dir="ltr" className="text-xs font-medium">
                  {l.name}
                </span>
                <span dir="ltr" className="muted text-[11px]">
                  {l.sounds.slice(0, 2).join(', ')}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'cards' && (
        <div className="mx-auto max-w-md space-y-4">
          <button
            onClick={() => setFlipped((f) => !f)}
            className="card flex min-h-72 w-full flex-col items-center justify-center gap-3"
            aria-label={
              flipped ? tr('Показать букву', 'Show the letter') : tr('Перевернуть карточку', 'Flip the card')
            }
          >
            {!flipped ? (
              <>
                <He className="text-9xl">{current.letter}</He>
                <span className="muted flex items-center gap-1 text-sm">
                  <RotateCw size={14} /> {tr('Нажмите, чтобы увидеть ответ', 'Tap to see the answer')}
                </span>
              </>
            ) : (
              <div className="animate-pop-in space-y-2 text-center">
                <div className="text-3xl font-bold">{current.name}</div>
                <div className="text-lg">
                  {tr('Звук', 'Sound')}: {current.sounds.join(', ')}
                </div>
                <div className="muted text-sm">{current.pronunciation}</div>
                {cursive && <He className="block font-cursive text-6xl">{current.letter}</He>}
                <div className="text-sm">
                  <He className="text-xl">{current.example.hebrew}</He> — {current.example.transcription},{' '}
                  {current.example.translation}
                </div>
              </div>
            )}
          </button>
          <div className="flex items-center justify-between">
            <button
              className="btn-secondary"
              onClick={() => {
                setCard((c) => (c - 1 + LETTERS.length) % LETTERS.length);
                setFlipped(false);
              }}
              aria-label={tr('Предыдущая буква', 'Previous letter')}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="muted text-sm">
              {card + 1} / {LETTERS.length}
            </span>
            <button
              className="btn-secondary"
              onClick={() => {
                setCard((c) => (c + 1) % LETTERS.length);
                setFlipped(false);
              }}
              aria-label={tr('Следующая буква', 'Next letter')}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            className="card text-start transition hover:border-brand-300"
            onClick={() => startQuiz(['recognize'])}
          >
            <GraduationCap className="mb-2 text-brand-600" />
            <div className="font-semibold">{tr('Узнай букву', 'Recognise the letter')}</div>
            <div className="muted text-sm">
              {tr('Видите букву — выберите её название.', 'See a letter — choose its name.')}
            </div>
          </button>
          <button
            className="card text-start transition hover:border-brand-300"
            onClick={() => startQuiz(['name-to-letter'])}
          >
            <Table2 className="mb-2 text-sky-600" />
            <div className="font-semibold">{tr('Найди по названию', 'Find by name')}</div>
            <div className="muted text-sm">
              {tr('Видите название и звук — выберите букву.', 'See the name and sound — choose the letter.')}
            </div>
          </button>
          <button
            className="card text-start transition hover:border-brand-300 disabled:opacity-50"
            disabled={!cursive}
            onClick={() => startQuiz(['print-to-hand'])}
          >
            <PenLine className="mb-2 text-violet-600" />
            <div className="font-semibold">{tr('Печатная → рукописная', 'Printed → handwritten')}</div>
            <div className="muted text-sm">
              {cursive
                ? tr(
                    'Найдите рукописную форму печатной буквы.',
                    'Find the handwritten form of a printed letter.',
                  )
                : tr('Недоступно: нет рукописного шрифта.', 'Unavailable: no handwriting font.')}
            </div>
          </button>
          <button
            className="card text-start transition hover:border-brand-300 disabled:opacity-50"
            disabled={!cursive}
            onClick={() => startQuiz(['hand-to-print'])}
          >
            <PenLine className="mb-2 text-rose-600" />
            <div className="font-semibold">{tr('Рукописная → печатная', 'Handwritten → printed')}</div>
            <div className="muted text-sm">
              {cursive
                ? tr('Узнайте рукописную букву.', 'Recognise a handwritten letter.')
                : tr('Недоступно: нет рукописного шрифта.', 'Unavailable: no handwriting font.')}
            </div>
          </button>
          <button
            className="card text-start transition hover:border-brand-300 sm:col-span-2"
            onClick={() =>
              startQuiz(
                cursive
                  ? ['recognize', 'name-to-letter', 'print-to-hand', 'hand-to-print']
                  : ['recognize', 'name-to-letter'],
              )
            }
          >
            <div className="font-semibold">{tr('Смешанная тренировка', 'Mixed practice')}</div>
            <div className="muted text-sm">
              {tr(
                'Все доступные типы вопросов вперемешку — 12 вопросов.',
                'All available question types mixed — 12 questions.',
              )}
            </div>
          </button>
        </div>
      )}

      {tab === 'write' && (
        <div className="space-y-4">
          <div
            className="flex flex-wrap gap-1"
            dir="rtl"
            role="radiogroup"
            aria-label={tr('Буква для прописи', 'Letter to write')}
          >
            {LETTERS.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={writeLetter.id === l.id}
                onClick={() => setWriteLetter(l)}
                className={cn(
                  'hebrew h-10 w-10 rounded-xl text-xl',
                  writeLetter.id === l.id ? 'bg-brand-600 text-white' : 'bg-white shadow-sm dark:bg-ink-900',
                )}
                aria-label={l.name}
              >
                {l.letter}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium">{tr('Образец для обводки:', 'Tracing guide:')}</span>
            <Segmented
              label={tr('Образец', 'Guide')}
              value={guide}
              onChange={setGuide}
              options={[
                { value: 'none', label: tr('Без образца', 'No guide') },
                { value: 'print', label: tr('Печатный', 'Printed') },
                ...(cursive ? [{ value: 'cursive' as const, label: tr('Рукописный', 'Handwritten') }] : []),
              ]}
            />
          </div>
          <HandwritingCanvas letter={writeLetter.letter} guide={guide} />
          <p className="muted text-sm">
            {tr(
              'Пишите пальцем, стилусом или мышью. Автоматического распознавания почерка нет — сравните свой вариант с образцом',
              'Write with your finger, a stylus or a mouse. There is no automatic handwriting recognition — compare your writing with the sample',
            )}
            {cursive
              ? '.'
              : tr(' (доступен только печатный образец).', ' (only the printed sample is available).')}
          </p>
        </div>
      )}

      {detail && <LetterDetail l={detail} cursive={cursive} onClose={() => setDetail(null)} />}
    </div>
  );
}
