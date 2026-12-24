import type { AuthoredExercise, LessonSentence, ReviewState, VocabularyItem } from '@/types';
import { masteryOf } from '@/services/srs';
import { sentenceToTiles } from '@/services/answers';
import { normalizeHebrew } from '@/utils/hebrew';
import { normalizeRussian } from '@/utils/russian';
import { sample, shuffle, shuffleAvoidingAdjacent, type Rng } from '@/utils/random';
import { tr } from '@/i18n';
import type { BuilderQuestion, ChoiceQuestion, MatchingQuestion, Question, TypeQuestion } from './types';

export interface GenerationOptions {
  rng?: Rng;
  listeningAvailable: boolean;
  typingEnabled: boolean;
}

const genderOf = (w: VocabularyItem) => !!(w.forms?.masculine && w.forms.feminine);

function translationKeys(w: VocabularyItem): Set<string> {
  return new Set([w.translation, ...w.acceptedTranslations].map(normalizeRussian));
}

/** Pick distractor words: distinct meaning and spelling, same part of speech preferred. */
export function pickDistractors(
  target: VocabularyItem,
  pool: VocabularyItem[],
  n: number,
  rng: Rng,
  preferSamePos = true,
): VocabularyItem[] {
  const targetKeys = translationKeys(target);
  const targetHe = normalizeHebrew(target.hebrew);
  const usedTr = new Set<string>([normalizeRussian(target.translation)]);
  const usedHe = new Set<string>([targetHe]);
  const candidates = shuffle(
    pool.filter((w) => {
      if (w.id === target.id || normalizeHebrew(w.hebrew) === targetHe) return false;
      for (const k of translationKeys(w)) if (targetKeys.has(k)) return false;
      return true;
    }),
    rng,
  );
  const ordered = preferSamePos
    ? [
        ...candidates.filter((w) => w.partOfSpeech === target.partOfSpeech),
        ...candidates.filter((w) => w.partOfSpeech !== target.partOfSpeech),
      ]
    : candidates;
  const out: VocabularyItem[] = [];
  for (const w of ordered) {
    const tr = normalizeRussian(w.translation);
    const he = normalizeHebrew(w.hebrew);
    if (usedTr.has(tr) || usedHe.has(he)) continue;
    usedTr.add(tr);
    usedHe.add(he);
    out.push(w);
    if (out.length === n) break;
  }
  return out;
}

let counter = 0;
const qid = (type: string, ref: string) => `${type}:${ref}:${++counter}`;

export function mcHebrewToRussian(
  w: VocabularyItem,
  pool: VocabularyItem[],
  rng: Rng,
): ChoiceQuestion | null {
  const d = pickDistractors(w, pool, 3, rng);
  if (d.length < 2) return null;
  return {
    kind: 'choice',
    id: qid('mc-he-ru', w.id),
    type: 'mc-he-ru',
    wordIds: [w.id],
    title: tr('Выберите перевод', 'Choose the translation'),
    prompt: w.hebrew,
    promptLang: 'he',
    promptSub: w.transcription,
    audio: w.hebrew,
    options: shuffle([w.translation, ...d.map((x) => x.translation)], rng),
    optionsLang: 'ru',
    answer: w.translation,
    explanation: w.notes,
  };
}

export function mcRussianToHebrew(
  w: VocabularyItem,
  pool: VocabularyItem[],
  rng: Rng,
): ChoiceQuestion | null {
  const d = pickDistractors(w, pool, 3, rng);
  if (d.length < 2) return null;
  return {
    kind: 'choice',
    id: qid('mc-ru-he', w.id),
    type: 'mc-ru-he',
    wordIds: [w.id],
    title: tr('Выберите слово на иврите', 'Choose the Hebrew word'),
    prompt: w.translation,
    promptLang: 'ru',
    audio: w.hebrew,
    options: shuffle([w.hebrew, ...d.map((x) => x.hebrew)], rng),
    optionsLang: 'he',
    answer: w.hebrew,
    hint: `${tr('Транскрипция', 'Transcription')}: ${w.transcription}`,
    explanation: `${w.hebrew} — ${w.transcription}`,
  };
}

export function writeHebrew(w: VocabularyItem): TypeQuestion {
  const accepted = [w.hebrew];
  if (w.forms?.masculine?.hebrew) accepted.push(w.forms.masculine.hebrew);
  return {
    kind: 'type',
    id: qid('write-he', w.id),
    type: 'write-he',
    wordIds: [w.id],
    title: tr('Напишите на иврите', 'Type in Hebrew'),
    prompt: w.translation,
    promptLang: 'ru',
    answerLang: 'he',
    audio: w.hebrew,
    accepted,
    displayAnswer: w.hebrew,
    hint: `${tr('Транскрипция', 'Transcription')}: ${w.transcription}`,
    explanation: genderOf(w)
      ? tr(
          'Пишите форму мужского рода, если не указано иное.',
          'Use the masculine form unless stated otherwise.',
        )
      : w.notes,
  };
}

export function writeRussian(w: VocabularyItem): TypeQuestion {
  return {
    kind: 'type',
    id: qid('write-ru', w.id),
    type: 'write-ru',
    wordIds: [w.id],
    title: tr('Напишите перевод', 'Type the translation'),
    prompt: w.hebrew,
    promptLang: 'he',
    promptSub: w.transcription,
    answerLang: 'ru',
    audio: w.hebrew,
    accepted: [w.translation, ...w.acceptedTranslations],
    displayAnswer: w.translation,
    hint: tr(`Начинается на «${w.translation.slice(0, 1)}»`, `Starts with “${w.translation.slice(0, 1)}”`),
    explanation: w.notes,
  };
}

export function listeningChoose(w: VocabularyItem, pool: VocabularyItem[], rng: Rng): ChoiceQuestion | null {
  const asHebrew = rng() < 0.5;
  const d = pickDistractors(w, pool, 3, rng);
  if (d.length < 2) return null;
  return {
    kind: 'choice',
    id: qid('listening-choose', w.id),
    type: 'listening-choose',
    wordIds: [w.id],
    title: asHebrew
      ? tr('Послушайте и выберите слово', 'Listen and choose the word')
      : tr('Послушайте и выберите перевод', 'Listen and choose the translation'),
    prompt: w.hebrew,
    promptLang: 'he',
    promptSub: w.transcription,
    hidePrompt: true,
    audio: w.hebrew,
    options: shuffle(
      asHebrew ? [w.hebrew, ...d.map((x) => x.hebrew)] : [w.translation, ...d.map((x) => x.translation)],
      rng,
    ),
    optionsLang: asHebrew ? 'he' : 'ru',
    answer: asHebrew ? w.hebrew : w.translation,
  };
}

export function listeningType(
  text: string,
  translation: string,
  wordIds: string[],
  ref: string,
  transcription?: string,
): TypeQuestion {
  return {
    kind: 'type',
    id: qid('listening-type', ref),
    type: 'listening-type',
    wordIds,
    title: tr('Напишите, что услышали', 'Type what you hear'),
    prompt: text,
    promptLang: 'he',
    promptSub: transcription,
    hidePrompt: true,
    answerLang: 'he',
    audio: text,
    accepted: [text],
    displayAnswer: text,
    explanation: `${tr('Перевод', 'Translation')}: ${translation}`,
    hint: transcription ? `${tr('Транскрипция', 'Transcription')}: ${transcription}` : undefined,
  };
}

export function genderQuestion(w: VocabularyItem, rng: Rng): ChoiceQuestion | null {
  const m = w.forms?.masculine;
  const f = w.forms?.feminine;
  if (!m || !f) return null;
  const sameSpelling = normalizeHebrew(m.hebrew) === normalizeHebrew(f.hebrew);
  if (sameSpelling) {
    // Same spelling: train pronunciation instead (e.g. רוצה: роцэ́ / роца́).
    const wantFem = rng() < 0.5;
    return {
      kind: 'choice',
      id: qid('gender-form', w.id),
      type: 'gender-form',
      wordIds: [w.id],
      title: tr('Мужской или женский род', 'Masculine or feminine'),
      prompt: tr(
        `${wantFem ? 'Женщина' : 'Мужчина'} говорит «${w.translation.toLowerCase()}» (${w.hebrew}). Как это звучит?`,
        `${wantFem ? 'A woman' : 'A man'} says “${w.translation.toLowerCase()}” (${w.hebrew}). How does it sound?`,
      ),
      promptLang: 'ru',
      options: shuffle([m.transcription, f.transcription], rng),
      optionsLang: 'ru',
      answer: wantFem ? f.transcription : m.transcription,
      audio: undefined,
      explanation: tr(
        `${w.hebrew} пишется одинаково в обоих родах: ${m.transcription} (м.р.) / ${f.transcription} (ж.р.).`,
        `${w.hebrew} is spelled the same in both genders: ${m.transcription} (m.) / ${f.transcription} (f.).`,
      ),
    };
  }
  const wantFem = rng() < 0.5;
  return {
    kind: 'choice',
    id: qid('gender-form', w.id),
    type: 'gender-form',
    wordIds: [w.id],
    title: tr('Мужской или женский род', 'Masculine or feminine'),
    prompt: tr(
      `${wantFem ? 'Говорит женщина' : 'Говорит мужчина'}. Выберите форму слова «${w.translation.toLowerCase()}».`,
      `${wantFem ? 'A woman is speaking' : 'A man is speaking'}. Choose the form of “${w.translation.toLowerCase()}”.`,
    ),
    promptLang: 'ru',
    options: shuffle([m.hebrew, f.hebrew], rng),
    optionsLang: 'he',
    answer: wantFem ? f.hebrew : m.hebrew,
    audio: wantFem ? f.hebrew : m.hebrew,
    explanation: tr(
      `Мужской род: ${m.hebrew} (${m.transcription}), женский: ${f.hebrew} (${f.transcription}).`,
      `Masculine: ${m.hebrew} (${m.transcription}), feminine: ${f.hebrew} (${f.transcription}).`,
    ),
  };
}

export function matchingQuestion(words: VocabularyItem[], rng: Rng, max = 5): MatchingQuestion | null {
  const usedHe = new Set<string>();
  const usedRu = new Set<string>();
  const chosen: VocabularyItem[] = [];
  for (const w of shuffle(words, rng)) {
    const he = normalizeHebrew(w.hebrew);
    const ru = normalizeRussian(w.translation);
    if (usedHe.has(he) || usedRu.has(ru)) continue;
    usedHe.add(he);
    usedRu.add(ru);
    chosen.push(w);
    if (chosen.length === max) break;
  }
  if (chosen.length < 3) return null;
  return {
    kind: 'matching',
    id: qid('matching', chosen.map((w) => w.id).join('+')),
    type: 'matching',
    wordIds: chosen.map((w) => w.id),
    title: tr('Соедините пары', 'Match the pairs'),
    pairs: chosen.map((w) => ({ id: w.id, hebrew: w.hebrew, russian: w.translation, wordId: w.id })),
  };
}

export function builderFromSentence(s: LessonSentence, pool: VocabularyItem[], rng: Rng): BuilderQuestion {
  const tiles = sentenceToTiles(s.hebrew);
  const inSentence = new Set(tiles.map(normalizeHebrew));
  const extras = sample(
    pool.filter((w) => !w.hebrew.includes(' ') && !inSentence.has(normalizeHebrew(w.hebrew))),
    tiles.length >= 5 ? 1 : 2,
    rng,
  ).map((w) => w.hebrew);
  return {
    kind: 'builder',
    id: qid('sentence-builder', s.id),
    type: 'sentence-builder',
    wordIds: [],
    title: tr('Составьте предложение', 'Build the sentence'),
    prompt: s.translation,
    tiles: shuffle([...tiles, ...extras], rng),
    accepted: [s.hebrew, ...(s.alternativeHebrew ?? [])],
    displayAnswer: s.hebrew,
    audio: s.hebrew,
    explanation: `${s.transcription}${s.notes ? ` · ${s.notes}` : ''}`,
  };
}

export function translateSentenceToRussian(s: LessonSentence): TypeQuestion {
  return {
    kind: 'type',
    id: qid('write-ru', s.id),
    type: 'write-ru',
    wordIds: [],
    title: tr('Переведите предложение', 'Translate the sentence'),
    prompt: s.hebrew,
    promptLang: 'he',
    promptSub: s.transcription,
    answerLang: 'ru',
    audio: s.hebrew,
    accepted: [s.translation, ...(s.acceptedTranslations ?? [])],
    displayAnswer: s.translation,
    explanation: s.notes,
  };
}

/** Blank out one known word of a sentence. */
export function missingWordFromSentence(
  s: LessonSentence,
  vocab: VocabularyItem[],
  rng: Rng,
): ChoiceQuestion | null {
  const tokens = sentenceToTiles(s.hebrew);
  const singles = vocab.filter((w) => !w.hebrew.includes(' '));
  const byHe = new Map(singles.map((w) => [normalizeHebrew(w.hebrew), w]));
  const candidates = tokens
    .map((t, i) => ({ t, i, w: byHe.get(normalizeHebrew(t)) }))
    .filter((c) => c.w && c.w.partOfSpeech !== 'pronoun');
  if (!candidates.length) return null;
  const pick = candidates[Math.floor(rng() * candidates.length)];
  if (!pick?.w) return null;
  const target = pick.w;
  // Distractors from other parts of speech make the blank unambiguous.
  const d = pickDistractors(
    target,
    singles.filter((w) => !tokens.some((t) => normalizeHebrew(t) === normalizeHebrew(w.hebrew))),
    2,
    rng,
    false,
  ).filter((x) => x.partOfSpeech !== target.partOfSpeech);
  if (d.length < 2) return null;
  const sentence = s.hebrew.replace(pick.t, '___');
  return {
    kind: 'choice',
    id: qid('missing-word', s.id),
    type: 'missing-word',
    wordIds: [target.id],
    title: tr('Вставьте пропущенное слово', 'Fill in the missing word'),
    prompt: sentence,
    promptLang: 'he',
    promptSub: s.translation,
    options: shuffle([target.hebrew, ...d.map((x) => x.hebrew)], rng),
    optionsLang: 'he',
    answer: target.hebrew,
    audio: s.hebrew,
    explanation: `${s.hebrew} — ${s.transcription}`,
  };
}

/** Turn an authored exercise from a lesson file into a runtime question. */
export function fromAuthored(e: AuthoredExercise, opts: GenerationOptions): Question | null {
  const rng = opts.rng ?? Math.random;
  switch (e.type) {
    case 'choice':
      return {
        kind: 'choice',
        id: qid('choice', e.id),
        sourceId: e.id,
        type: e.promptLang === 'he' ? 'mc-he-ru' : 'mc-ru-he',
        wordIds: [],
        title: tr('Выберите ответ', 'Choose the answer'),
        prompt: e.prompt,
        promptLang: e.promptLang,
        options: shuffle(e.options, rng),
        optionsLang: e.optionsLang,
        answer: e.answer,
        hint: e.hint,
        explanation: e.explanation,
        audio: e.promptLang === 'he' ? e.prompt : e.optionsLang === 'he' ? e.answer : undefined,
      };
    case 'translate-to-hebrew':
      if (!opts.typingEnabled) return null;
      return {
        kind: 'type',
        id: qid('write-he', e.id),
        sourceId: e.id,
        type: 'write-he',
        wordIds: [],
        title: tr('Переведите на иврит', 'Translate into Hebrew'),
        prompt: e.prompt,
        promptLang: 'ru',
        answerLang: 'he',
        accepted: e.answers,
        displayAnswer: e.answers[0] ?? '',
        hint: e.hint,
        explanation: e.explanation,
        audio: e.answers[0],
      };
    case 'translate-to-russian':
      if (!opts.typingEnabled) return null;
      return {
        kind: 'type',
        id: qid('write-ru', e.id),
        sourceId: e.id,
        type: 'write-ru',
        wordIds: [],
        title: tr('Переведите на русский', 'Translate into English'),
        prompt: e.prompt,
        promptLang: 'he',
        promptSub: e.transcription,
        answerLang: 'ru',
        accepted: e.answers,
        displayAnswer: e.answers[0] ?? '',
        hint: e.hint,
        explanation: e.explanation,
        audio: e.prompt,
      };
    case 'sentence-builder':
      return {
        kind: 'builder',
        id: qid('sentence-builder', e.id),
        sourceId: e.id,
        type: 'sentence-builder',
        wordIds: [],
        title: tr('Составьте предложение', 'Build the sentence'),
        prompt: e.prompt,
        tiles: shuffle([...sentenceToTiles(e.answers[0] ?? ''), ...(e.extraTiles ?? [])], rng),
        accepted: e.answers,
        displayAnswer: e.answers[0] ?? '',
        hint: e.hint,
        explanation: e.explanation,
        audio: e.answers[0],
      };
    case 'missing-word': {
      const full = e.sentence.replace('___', e.answer);
      if (e.options?.length) {
        return {
          kind: 'choice',
          id: qid('missing-word', e.id),
          sourceId: e.id,
          type: 'missing-word',
          wordIds: [],
          title: tr('Вставьте пропущенное слово', 'Fill in the missing word'),
          prompt: e.sentence,
          promptLang: 'he',
          promptSub: e.translation,
          options: shuffle(e.options, rng),
          optionsLang: 'he',
          answer: e.answer,
          hint: e.hint,
          explanation: e.explanation,
          audio: full,
        };
      }
      if (!opts.typingEnabled) return null;
      return {
        kind: 'type',
        id: qid('missing-word', e.id),
        sourceId: e.id,
        type: 'missing-word',
        wordIds: [],
        title: tr('Впишите пропущенное слово', 'Type the missing word'),
        prompt: e.sentence,
        promptLang: 'he',
        promptSub: e.translation,
        answerLang: 'he',
        accepted: [e.answer],
        displayAnswer: e.answer,
        hint: e.hint,
        explanation: e.explanation,
        audio: full,
      };
    }
    case 'gender-form':
      return {
        kind: 'choice',
        id: qid('gender-form', e.id),
        sourceId: e.id,
        type: 'gender-form',
        wordIds: [],
        title: tr('Мужской или женский род', 'Masculine or feminine'),
        prompt: e.situation,
        promptLang: 'ru',
        options: shuffle(e.options, rng),
        optionsLang: 'he',
        answer: e.answer,
        hint: e.hint,
        explanation: e.explanation,
        audio: e.answer,
      };
    case 'listening':
      if (!opts.listeningAvailable) return null;
      if (e.mode === 'choose-translation' && e.options?.length) {
        return {
          kind: 'choice',
          id: qid('listening-choose', e.id),
          sourceId: e.id,
          type: 'listening-choose',
          wordIds: [],
          title: tr('Послушайте и выберите перевод', 'Listen and choose the translation'),
          prompt: e.text,
          promptLang: 'he',
          hidePrompt: true,
          options: shuffle(e.options, rng),
          optionsLang: 'ru',
          answer: e.translation,
          hint: e.hint,
          explanation: e.explanation,
          audio: e.text,
        };
      }
      if (!opts.typingEnabled) return null;
      return { ...listeningType(e.text, e.translation, [], e.id), sourceId: e.id, hint: e.hint };
    case 'matching':
      return {
        kind: 'matching',
        id: qid('matching', e.id),
        sourceId: e.id,
        type: 'matching',
        wordIds: [],
        title: tr('Соедините пары', 'Match the pairs'),
        pairs: e.pairs.map((p, i) => ({ id: `${e.id}-${i}`, hebrew: p.hebrew, russian: p.russian })),
        hint: e.hint,
        explanation: e.explanation,
      };
  }
}

/** Choose an exercise for a word based on how well it is known. */
export function questionForWord(
  w: VocabularyItem,
  review: ReviewState | undefined,
  pool: VocabularyItem[],
  opts: GenerationOptions,
): Question | null {
  const rng = opts.rng ?? Math.random;
  const level = masteryOf(review);
  const choices: (() => Question | null)[] = [];
  if (level === 'new') {
    choices.push(
      () => mcHebrewToRussian(w, pool, rng),
      () => mcRussianToHebrew(w, pool, rng),
    );
  } else if (level === 'learning') {
    choices.push(
      () => mcRussianToHebrew(w, pool, rng),
      () => mcHebrewToRussian(w, pool, rng),
    );
    if (opts.typingEnabled) choices.push(() => writeRussian(w));
    if (opts.listeningAvailable) choices.push(() => listeningChoose(w, pool, rng));
    if (genderOf(w)) choices.push(() => genderQuestion(w, rng));
  } else {
    if (opts.typingEnabled)
      choices.push(
        () => writeHebrew(w),
        () => writeRussian(w),
      );
    choices.push(() => mcRussianToHebrew(w, pool, rng));
    if (opts.listeningAvailable) {
      choices.push(() => listeningChoose(w, pool, rng));
      if (opts.typingEnabled)
        choices.push(() => listeningType(w.hebrew, w.translation, [w.id], w.id, w.transcription));
    }
    if (genderOf(w)) choices.push(() => genderQuestion(w, rng));
  }
  for (const make of shuffle(choices, rng)) {
    const q = make();
    if (q) return q;
  }
  return writeRussianFallback(w, opts);
}

function writeRussianFallback(w: VocabularyItem, opts: GenerationOptions): Question | null {
  return opts.typingEnabled ? writeRussian(w) : null;
}

export interface LessonSessionInput {
  words: VocabularyItem[];
  reviews: Map<string, ReviewState>;
  allWords: VocabularyItem[];
  sentences: LessonSentence[];
  authored: AuthoredExercise[];
  count: number;
}

/** Build a varied lesson session: words, sentences and authored exercises, randomly mixed. */
export function buildLessonSession(input: LessonSessionInput, opts: GenerationOptions): Question[] {
  const rng = opts.rng ?? Math.random;
  const pool = input.allWords.length >= 4 ? input.allWords : input.words;
  const out: Question[] = [];

  const authored = shuffle(input.authored, rng)
    .map((e) => fromAuthored(e, opts))
    .filter((q): q is Question => !!q);
  const authoredQuota = Math.min(authored.length, Math.max(2, Math.round(input.count * 0.35)));
  out.push(...authored.slice(0, authoredQuota));

  const sentenceQuota = Math.min(input.sentences.length, Math.max(1, Math.round(input.count * 0.2)));
  for (const s of sample(input.sentences, sentenceQuota, rng)) {
    const r = rng();
    if (r < 0.5) out.push(builderFromSentence(s, pool, rng));
    else if (r < 0.75 && opts.typingEnabled) out.push(translateSentenceToRussian(s));
    else out.push(missingWordFromSentence(s, pool, rng) ?? builderFromSentence(s, pool, rng));
  }

  if (!out.some((q) => q.kind === 'matching')) {
    const m = matchingQuestion(input.words, rng);
    if (m) out.push(m);
  }

  // Prefer words that are new or weak.
  const weight = (w: VocabularyItem) => {
    const r = input.reviews.get(w.id);
    return { new: 0, learning: 1, reviewing: 2, known: 3, mastered: 4 }[masteryOf(r)] + rng();
  };
  const words = [...input.words].sort((a, b) => weight(a) - weight(b));
  for (const w of words) {
    if (out.length >= input.count) break;
    const q = questionForWord(w, input.reviews.get(w.id), pool, opts);
    if (q) out.push(q);
  }
  return orderQuestions(out.slice(0, Math.max(input.count, authoredQuota + sentenceQuota + 1)), rng);
}

/** Review/practice: one question per word, plus a matching round when there are enough words. */
export function buildWordSession(
  words: VocabularyItem[],
  reviews: Map<string, ReviewState>,
  allWords: VocabularyItem[],
  opts: GenerationOptions,
  withMatching = true,
): Question[] {
  const rng = opts.rng ?? Math.random;
  const pool = allWords.length >= 4 ? allWords : words;
  const out: Question[] = [];
  for (const w of words) {
    const q = questionForWord(w, reviews.get(w.id), pool, opts);
    if (q) out.push(q);
  }
  if (withMatching && words.length >= 4) {
    const m = matchingQuestion(words, rng);
    if (m) out.push(m);
  }
  return orderQuestions(out, rng);
}

/** Randomise order, avoiding the same word twice in a row; keep matching rounds away from the very start. */
export function orderQuestions(qs: Question[], rng: Rng): Question[] {
  const ordered = shuffleAvoidingAdjacent(qs, (q) => q.wordIds[0] ?? q.id, rng);
  const mIdx = ordered.findIndex((q) => q.kind === 'matching');
  if (mIdx === 0 && ordered.length > 2) {
    const [m] = ordered.splice(0, 1);
    ordered.splice(Math.min(2, ordered.length), 0, m as Question);
  }
  return ordered;
}

/** Fresh copies of questions (new ids) — used for "practise mistakes again". */
export function cloneForRetry(qs: Question[], rng: Rng = Math.random): Question[] {
  return shuffle(
    qs.map((q) => {
      const copy = { ...q, id: qid(q.type, `again-${q.id}`), isRetry: false } as Question;
      if (copy.kind === 'choice') copy.options = shuffle(copy.options, rng);
      if (copy.kind === 'builder') copy.tiles = shuffle(copy.tiles, rng);
      return copy;
    }),
    rng,
  );
}
