import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Eye, EyeOff, Keyboard, List, MessageCircle, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFeedback } from '@/components/Feedback';
import { HebrewInput } from '@/components/HebrewInput';
import { SpeakButton } from '@/components/SpeakButton';
import { EmptyState, He, Mixed, Segmented, cn } from '@/components/ui';
import { completeSession, recordAnswer } from '@/db/progress';
import { allDialogues } from '@/db/stats';
import { useSettings } from '@/hooks/useSettings';
import { useSpeech } from '@/hooks/useSpeech';
import { tr } from '@/i18n';
import type { DialogueResponse } from '@/types';
import { canonicalFinals, normalizeHebrew } from '@/utils/hebrew';
import { shuffle, uid } from '@/utils/random';

interface Turn {
  speaker: string;
  hebrew: string;
  transcription: string;
  translation: string;
  mine: boolean;
}

function qualityText(q: DialogueResponse['quality']): string {
  return {
    best: tr('Отлично!', 'Excellent!'),
    good: tr('Хорошо!', 'Good!'),
    wrong: tr('Не совсем', 'Not quite'),
  }[q];
}

export function matchTypedResponse(
  input: string,
  responses: DialogueResponse[],
): DialogueResponse | undefined {
  const key = canonicalFinals(normalizeHebrew(input));
  if (!key) return undefined;
  return responses.find((r) => canonicalFinals(normalizeHebrew(r.hebrew)) === key);
}

export function ConversationPlayer() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const speech = useSpeech();
  const { celebrate, announceAchievements } = useFeedback();
  const dialogues = useLiveQuery(() => allDialogues(), []);
  const dialogue = dialogues?.find((d) => d.id === id);

  const [run, setRun] = useState(0);
  const sessionId = useMemo(() => uid('dialogue'), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  const startedAt = useMemo(() => new Date().toISOString(), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [picked, setPicked] = useState<DialogueResponse | null>(null);
  const [mode, setMode] = useState<'choose' | 'type'>('choose');
  const [typed, setTyped] = useState('');
  const [unrecognized, setUnrecognized] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [finished, setFinished] = useState(false);
  const stats = useRef({ nodes: 0, firstTry: 0, xp: 0, attempts: 0, answeredNodes: new Set<string>() });
  const turnStart = useRef(Date.now());
  const bottom = useRef<HTMLDivElement>(null);

  const node = dialogue?.nodes.find((n) => n.id === (nodeId ?? dialogue.startNodeId));
  const options = useMemo(() => (node ? shuffle(node.responses) : []), [node]);

  useEffect(() => {
    if (!node) return;
    setTurns((t) =>
      t.length && t[t.length - 1]?.hebrew === node.hebrew && !t[t.length - 1]?.mine
        ? t
        : [
            ...t,
            {
              speaker: node.speaker,
              hebrew: node.hebrew,
              transcription: node.transcription,
              translation: node.translation,
              mine: false,
            },
          ],
    );
    if (settings.exercise.autoPlayAudio && speech.available) void speech.speak(node.hebrew);
    turnStart.current = Date.now();
  }, [node?.id, run]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, picked]);

  if (!dialogues) return null;
  if (!dialogue || !node) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <EmptyState
          icon={<MessageCircle />}
          title={tr('Диалог не найден', 'Dialogue not found')}
          action={
            <Link className="btn-primary" to="/conversations">
              {tr('Ко всем диалогам', 'All dialogues')}
            </Link>
          }
        />
      </div>
    );
  }

  const choose = async (r: DialogueResponse) => {
    if (picked) return;
    setPicked(r);
    setUnrecognized(false);
    const s = stats.current;
    const correct = r.quality !== 'wrong';
    const firstForNode = !s.answeredNodes.has(node.id);
    if (firstForNode) {
      s.answeredNodes.add(node.id);
      s.nodes++;
      if (correct) s.firstTry++;
    }
    const xp = correct && firstForNode ? (r.quality === 'best' ? 10 : 7) : 0;
    s.xp += xp;
    s.attempts++;
    await recordAnswer({
      sessionId,
      questionKey: `${node.id}:${s.attempts}`,
      exerciseType: 'conversation',
      wordIds: [],
      correct,
      xp,
      durationMs: Date.now() - turnStart.current,
      prompt: node.hebrew,
      userAnswer: r.hebrew,
      expectedAnswer: node.responses
        .filter((x) => x.quality !== 'wrong')
        .map((x) => x.hebrew)
        .join(' / '),
    });
  };

  const proceed = async () => {
    if (!picked) return;
    if (picked.quality === 'wrong') {
      setPicked(null);
      setTyped('');
      return;
    }
    setTurns((t) => [
      ...t,
      {
        speaker: tr('Вы', 'You'),
        hebrew: picked.hebrew,
        transcription: picked.transcription,
        translation: picked.translation,
        mine: true,
      },
    ]);
    setPicked(null);
    setTyped('');
    if (picked.next) {
      setNodeId(picked.next);
    } else {
      setFinished(true);
      const s = stats.current;
      const res = await completeSession({
        id: sessionId,
        kind: 'conversation',
        lessonId: dialogue.id,
        startedAt,
        total: s.nodes,
        correctFirstTry: s.firstTry,
        answerXp: s.xp,
        durationSec: (Date.now() - Date.parse(startedAt)) / 1000,
      });
      celebrate();
      announceAchievements(res.unlocked);
    }
  };

  const submitTyped = () => {
    const m = matchTypedResponse(typed, node.responses);
    if (m) void choose(m);
    else setUnrecognized(true);
  };

  const alternatives = picked
    ? node.responses.filter((r) => r.id !== picked.id && r.quality !== 'wrong')
    : [];

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-ink-50/95 py-3 backdrop-blur dark:bg-ink-950/95">
        <button
          className="btn-ghost btn-sm"
          onClick={() => navigate('/conversations')}
          aria-label={tr('Назад к диалогам', 'Back to dialogues')}
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold">{dialogue.title}</h1>
          <p className="muted truncate text-xs">{dialogue.setting}</p>
        </div>
        <button
          className="btn-ghost btn-sm"
          onClick={() => setShowTranslation((v) => !v)}
          aria-pressed={showTranslation}
        >
          {showTranslation ? <EyeOff size={16} /> : <Eye size={16} />}{' '}
          <span className="hidden sm:inline">{tr('Перевод', 'Translation')}</span>
        </button>
      </header>

      <div className="flex-1 space-y-3 py-4" aria-live="polite">
        {turns.map((t, i) => (
          <div key={i} className={cn('flex', t.mine ? 'justify-start' : 'justify-end')}>
            <div
              className={cn(
                'max-w-[85%] rounded-3xl px-4 py-3 shadow-sm',
                t.mine ? 'rounded-bl-md bg-brand-600 text-white' : 'rounded-br-md bg-white dark:bg-ink-900',
              )}
            >
              <div
                className={cn(
                  'mb-1 text-xs font-semibold',
                  t.mine ? 'text-brand-100' : 'text-brand-700 dark:text-brand-300',
                )}
              >
                {t.speaker}
              </div>
              <div className="flex items-start gap-2">
                <He className="text-xl leading-snug">{t.hebrew}</He>
                {!t.mine && <SpeakButton text={t.hebrew} size="sm" />}
              </div>
              {settings.showTranscription && (
                <div className={cn('text-sm', t.mine ? 'text-brand-100' : 'muted')}>{t.transcription}</div>
              )}
              {(showTranslation || t.mine) && (
                <div className={cn('text-sm', t.mine ? 'text-white/90' : '')}>{t.translation}</div>
              )}
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>

      {!finished ? (
        <div className="safe-bottom sticky bottom-0 -mx-4 space-y-3 border-t border-ink-100 bg-ink-50/95 px-4 py-4 backdrop-blur dark:border-ink-800 dark:bg-ink-950/95">
          {picked ? (
            <div
              className={cn(
                'animate-slide-up rounded-2xl p-4',
                picked.quality === 'wrong'
                  ? 'bg-red-50 dark:bg-red-950/50'
                  : 'bg-brand-50 dark:bg-brand-950/50',
              )}
              role="status"
            >
              <div className="font-bold">{qualityText(picked.quality)}</div>
              <He className="block text-lg">{picked.hebrew}</He>
              <div className="muted text-sm">
                {picked.transcription} — {picked.translation}
              </div>
              <p className="mt-2 text-sm">
                <Mixed text={picked.feedback} />
              </p>
              {alternatives.length > 0 && (
                <div className="mt-2 text-sm">
                  <div className="font-semibold">
                    {picked.quality === 'wrong'
                      ? tr('Правильные варианты:', 'Correct options:')
                      : tr('Также можно сказать:', 'You can also say:')}
                  </div>
                  {alternatives.map((a) => (
                    <div key={a.id}>
                      <He>{a.hebrew}</He> <span className="muted">— {a.translation}</span>
                    </div>
                  ))}
                </div>
              )}
              <button className="btn-primary mt-3 w-full" onClick={() => void proceed()} autoFocus>
                {picked.quality === 'wrong'
                  ? tr('Попробовать ещё раз', 'Try again')
                  : tr('Продолжить', 'Continue')}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{tr('Ваш ответ', 'Your reply')}</span>
                <Segmented
                  label={tr('Способ ответа', 'Reply mode')}
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'choose', label: tr('Выбрать', 'Choose') },
                    { value: 'type', label: tr('Написать', 'Type') },
                  ]}
                />
              </div>
              {mode === 'choose' ? (
                <div className="grid gap-2">
                  {options.map((r) => (
                    <button
                      key={r.id}
                      className="option flex-col items-stretch gap-0.5"
                      onClick={() => void choose(r)}
                    >
                      <He className="text-right text-lg">{r.hebrew}</He>
                      {settings.showTranscription && <span className="muted text-sm">{r.transcription}</span>}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <HebrewInput
                    value={typed}
                    onChange={(v) => {
                      setTyped(v);
                      setUnrecognized(false);
                    }}
                    onEnter={submitTyped}
                    showKeyboard={settings.exercise.showHebrewKeyboard}
                    mapPhysical={settings.exercise.mapPhysicalKeyboard}
                    ariaLabel={tr('Ваш ответ на иврите', 'Your reply in Hebrew')}
                    placeholder={tr('Напишите ответ на иврите…', 'Type your reply in Hebrew…')}
                    autoFocus
                  />
                  {unrecognized && (
                    <div className="rounded-2xl bg-amber-50 p-3 text-sm dark:bg-amber-950/40" role="alert">
                      {tr(
                        'Этот ответ не предусмотрен сценарием (он может быть верным, но проверить его без ИИ нельзя). Подходящие варианты:',
                        'This reply isn’t in the script (it may be correct, but it can’t be checked without AI). Suitable options:',
                      )}
                      {node.responses
                        .filter((r) => r.quality !== 'wrong')
                        .map((r) => (
                          <button
                            key={r.id}
                            className="mt-1 block text-start underline"
                            onClick={() => void choose(r)}
                          >
                            <He>{r.hebrew}</He> <span className="muted">— {r.translation}</span>
                          </button>
                        ))}
                    </div>
                  )}
                  <button className="btn-primary w-full" onClick={submitTyped} disabled={!typed.trim()}>
                    <Keyboard size={16} /> {tr('Ответить', 'Reply')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="safe-bottom space-y-3 py-6 text-center" data-testid="dialogue-finished">
          <h2 className="text-xl font-bold">{tr('Диалог завершён!', 'Dialogue complete!')}</h2>
          <p className="muted text-sm">
            {tr(
              `Ответов с первой попытки: ${stats.current.firstTry} из ${stats.current.nodes}`,
              `First-try answers: ${stats.current.firstTry} of ${stats.current.nodes}`,
            )}
          </p>
          <div className="flex justify-center gap-2">
            <button
              className="btn-secondary"
              onClick={() => {
                stats.current = { nodes: 0, firstTry: 0, xp: 0, attempts: 0, answeredNodes: new Set() };
                setTurns([]);
                setNodeId(null);
                setFinished(false);
                setRun((r) => r + 1);
              }}
            >
              <RotateCcw size={16} /> {tr('Ещё раз', 'Again')}
            </button>
            <Link to="/conversations" className="btn-primary">
              <List size={16} /> {tr('Все диалоги', 'All dialogues')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
