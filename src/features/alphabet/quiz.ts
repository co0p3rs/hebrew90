import { getLetters, type HebrewLetter } from '@/data/alphabet';
import { tr } from '@/i18n';
import { sample, shuffle, type Rng } from '@/utils/random';
import type { ChoiceQuestion } from '../exercises/engine/types';

export type LetterQuizMode = 'recognize' | 'name-to-letter' | 'print-to-hand' | 'hand-to-print';

let n = 0;

function distractors(target: HebrewLetter, count: number, rng: Rng): HebrewLetter[] {
  return sample(
    getLetters().filter((l) => l.id !== target.id),
    count,
    rng,
  );
}

export function letterQuestion(
  l: HebrewLetter,
  mode: LetterQuizMode,
  rng: Rng = Math.random,
): ChoiceQuestion {
  const d = distractors(l, 3, rng);
  const base = {
    kind: 'choice' as const,
    id: `letter:${mode}:${l.id}:${++n}`,
    type: 'letter' as const,
    wordIds: [],
    letter: l.letter,
  };
  const explanation = `${l.letter} — ${l.name}. ${l.pronunciation} ${tr('Пример', 'Example')}: ${l.example.hebrew} (${l.example.transcription}) — ${l.example.translation}.`;
  switch (mode) {
    case 'recognize':
      return {
        ...base,
        title: tr('Как называется эта буква?', 'What is this letter called?'),
        prompt: l.letter,
        promptLang: 'he',
        options: shuffle([l.name, ...d.map((x) => x.name)], rng),
        optionsLang: 'ru',
        answer: l.name,
        explanation,
      };
    case 'name-to-letter':
      return {
        ...base,
        title: tr(`Найдите букву «${l.name}»`, `Find the letter “${l.name}”`),
        prompt: tr(
          `Буква «${l.name}» — звук: ${l.sounds.join(', ')}`,
          `The letter “${l.name}” — sound: ${l.sounds.join(', ')}`,
        ),
        promptLang: 'ru',
        options: shuffle([l.letter, ...d.map((x) => x.letter)], rng),
        optionsLang: 'he',
        answer: l.letter,
        explanation,
      };
    case 'print-to-hand':
      return {
        ...base,
        title: tr('Выберите рукописную форму буквы', 'Choose the handwritten form of the letter'),
        prompt: l.letter,
        promptLang: 'he',
        options: shuffle([l.letter, ...d.map((x) => x.letter)], rng),
        optionsLang: 'he',
        answer: l.letter,
        optionsCursive: true,
        explanation,
      };
    case 'hand-to-print':
      return {
        ...base,
        title: tr('Какая это печатная буква?', 'Which printed letter is this?'),
        prompt: l.letter,
        promptLang: 'he',
        promptCursive: true,
        options: shuffle([l.letter, ...d.map((x) => x.letter)], rng),
        optionsLang: 'he',
        answer: l.letter,
        explanation,
      };
  }
}

export function buildLetterQuiz(
  modes: LetterQuizMode[],
  count = 12,
  rng: Rng = Math.random,
  pool: HebrewLetter[] = getLetters(),
): ChoiceQuestion[] {
  const letters = sample(pool, Math.min(count, pool.length), rng);
  return letters.map((l, i) => letterQuestion(l, modes[i % modes.length] as LetterQuizMode, rng));
}
