import { z } from 'zod';
import { containsHebrew } from '@/utils/hebrew';
import { getLang, tr } from '@/i18n';

// Validation messages below are written in Russian (the schema is built once at module load). They are
// translated when an issue is reported (see localizeMessage), so the active language is always used.

/** Current lesson file schema version. Bump when making breaking changes and add a migration below. */
export const LESSON_SCHEMA_VERSION = 1;

const id = z
  .string({ required_error: 'обязательное поле', invalid_type_error: 'должно быть строкой' })
  .min(1, 'не может быть пустым')
  .max(120, 'слишком длинный идентификатор')
  .regex(/^[a-z0-9][a-z0-9._-]*$/i, 'допустимы только латинские буквы, цифры, «-», «_» и «.»');

const text = z
  .string({ required_error: 'обязательное поле', invalid_type_error: 'должно быть строкой' })
  .trim()
  .min(1, 'не может быть пустым');

const hebrewText = text.refine(containsHebrew, 'должно содержать текст на иврите');
const optionalText = z.string().trim().optional();

export const PART_OF_SPEECH = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'conjunction',
  'preposition',
  'particle',
  'interjection',
  'numeral',
  'phrase',
  'other',
] as const;

/** Optional English overrides for learner-language fields (see src/i18n). */
const enOf = <T extends z.ZodRawShape>(shape: T) => z.object(shape).optional();

const wordFormSchema = z.object({
  hebrew: hebrewText,
  hebrewNikud: optionalText,
  transcription: text,
  en: enOf({ transcription: optionalText }),
});

const exampleSchema = z.object({
  hebrew: hebrewText,
  hebrewNikud: optionalText,
  transcription: text,
  translation: text,
  en: enOf({ transcription: optionalText, translation: optionalText }),
});

export const vocabularySchema = z.object({
  id,
  hebrew: hebrewText,
  hebrewNikud: optionalText,
  transcription: text,
  translation: text,
  acceptedTranslations: z.array(text).default([]),
  partOfSpeech: z
    .enum(PART_OF_SPEECH, {
      errorMap: () => ({ message: `допустимые значения: ${PART_OF_SPEECH.join(', ')}` }),
    })
    .default('other'),
  category: text.default('Общее'),
  forms: z
    .object({
      masculine: wordFormSchema.optional(),
      feminine: wordFormSchema.optional(),
      masculinePlural: wordFormSchema.optional(),
      femininePlural: wordFormSchema.optional(),
      plural: wordFormSchema.optional(),
    })
    .optional(),
  examples: z.array(exampleSchema).default([]),
  notes: optionalText,
  en: enOf({
    transcription: optionalText,
    translation: optionalText,
    acceptedTranslations: z.array(text).optional(),
    category: optionalText,
    notes: optionalText,
  }),
});

const grammarSchema = z.object({
  id,
  title: text,
  explanation: text,
  examples: z.array(exampleSchema).default([]),
  en: enOf({ title: optionalText, explanation: optionalText }),
});

const sentenceSchema = z.object({
  id,
  hebrew: hebrewText,
  hebrewNikud: optionalText,
  transcription: text,
  translation: text,
  acceptedTranslations: z.array(text).optional(),
  alternativeHebrew: z.array(hebrewText).optional(),
  notes: optionalText,
  en: enOf({
    transcription: optionalText,
    translation: optionalText,
    acceptedTranslations: z.array(text).optional(),
    notes: optionalText,
  }),
});

const exerciseEn = enOf({
  prompt: optionalText,
  options: z.array(text).optional(),
  answer: optionalText,
  answers: z.array(text).optional(),
  situation: optionalText,
  translation: optionalText,
  transcription: optionalText,
  hint: optionalText,
  explanation: optionalText,
  pairs: z.array(z.object({ hebrew: hebrewText, russian: text })).optional(),
});

const exerciseBase = { id, hint: optionalText, explanation: optionalText, en: exerciseEn };

const exerciseSchema = z
  .discriminatedUnion(
    'type',
    [
      z.object({
        ...exerciseBase,
        type: z.literal('choice'),
        prompt: text,
        promptLang: z.enum(['he', 'ru']),
        options: z.array(text).min(2, 'нужно минимум 2 варианта').max(6, 'не больше 6 вариантов'),
        answer: text,
        optionsLang: z.enum(['he', 'ru']),
      }),
      z.object({
        ...exerciseBase,
        type: z.literal('translate-to-hebrew'),
        prompt: text,
        answers: z.array(hebrewText).min(1),
      }),
      z.object({
        ...exerciseBase,
        type: z.literal('translate-to-russian'),
        prompt: hebrewText,
        transcription: optionalText,
        answers: z.array(text).min(1),
      }),
      z.object({
        ...exerciseBase,
        type: z.literal('sentence-builder'),
        prompt: text,
        answers: z.array(hebrewText).min(1),
        extraTiles: z.array(hebrewText).optional(),
      }),
      z.object({
        ...exerciseBase,
        type: z.literal('missing-word'),
        sentence: z
          .string({ required_error: 'обязательное поле' })
          .trim()
          .min(1, 'не может быть пустым')
          .refine(containsHebrew, 'должно содержать текст на иврите')
          .refine((s) => s.includes('___'), 'предложение должно содержать «___» на месте пропуска'),
        translation: text,
        answer: hebrewText,
        options: z.array(hebrewText).optional(),
      }),
      z.object({
        ...exerciseBase,
        type: z.literal('gender-form'),
        situation: text,
        options: z.array(hebrewText).min(2),
        answer: hebrewText,
      }),
      z.object({
        ...exerciseBase,
        type: z.literal('listening'),
        text: hebrewText,
        translation: text,
        mode: z.enum(['type', 'choose-translation']).default('type'),
        options: z.array(text).optional(),
      }),
      z.object({
        ...exerciseBase,
        type: z.literal('matching'),
        pairs: z
          .array(z.object({ hebrew: hebrewText, russian: text }))
          .min(2)
          .max(8),
      }),
    ],
    { errorMap: () => ({ message: 'неизвестный type упражнения' }) },
  )
  .superRefine((e, ctx) => {
    if ((e.type === 'choice' || e.type === 'gender-form') && !e.options.includes(e.answer)) {
      ctx.addIssue({
        code: 'custom',
        message: 'answer должен совпадать с одним из options',
        path: ['answer'],
      });
    }
    if (e.type === 'missing-word' && e.options && !e.options.includes(e.answer)) {
      ctx.addIssue({ code: 'custom', message: 'answer должен входить в options', path: ['answer'] });
    }
  });

const responseSchema = z.object({
  id,
  hebrew: hebrewText,
  transcription: text,
  translation: text,
  quality: z.enum(['best', 'good', 'wrong']),
  feedback: text,
  next: z.string().nullable(),
  en: enOf({ transcription: optionalText, translation: optionalText, feedback: optionalText }),
});

const nodeSchema = z.object({
  id,
  speaker: text,
  hebrew: hebrewText,
  transcription: text,
  translation: text,
  responses: z.array(responseSchema).default([]),
  en: enOf({ speaker: optionalText, transcription: optionalText, translation: optionalText }),
});

export const dialogueSchema = z
  .object({
    id,
    title: text,
    description: text,
    setting: text,
    en: enOf({ title: optionalText, description: optionalText, setting: optionalText }),
    startNodeId: z.string(),
    nodes: z.array(nodeSchema).min(1),
  })
  .superRefine((d, ctx) => {
    const ids = new Set(d.nodes.map((n) => n.id));
    if (!ids.has(d.startNodeId))
      ctx.addIssue({ code: 'custom', message: 'startNodeId не найден среди nodes', path: ['startNodeId'] });
    d.nodes.forEach((n, ni) =>
      n.responses.forEach((r, ri) => {
        if (r.next !== null && !ids.has(r.next))
          ctx.addIssue({
            code: 'custom',
            message: `next «${r.next}» не найден среди nodes`,
            path: ['nodes', ni, 'responses', ri, 'next'],
          });
      }),
    );
  });

export const lessonFileSchema = z
  .object({
    schemaVersion: z.literal(LESSON_SCHEMA_VERSION, {
      errorMap: () => ({ message: `поддерживается только schemaVersion = ${LESSON_SCHEMA_VERSION}` }),
    }),
    lesson: z.object({
      id,
      day: z
        .number({ invalid_type_error: 'должно быть числом' })
        .int('должно быть целым')
        .min(1, 'от 1 до 90')
        .max(90, 'от 1 до 90'),
      title: text,
      description: z.string().default(''),
      topic: optionalText,
      en: enOf({ title: optionalText, description: optionalText, topic: optionalText }),
      contentVersion: z.number().int().min(1).default(1),
      grammar: z.array(grammarSchema).default([]),
      vocabulary: z.array(vocabularySchema).default([]),
      sentences: z.array(sentenceSchema).default([]),
      exercises: z.array(exerciseSchema).default([]),
      dialogues: z.array(dialogueSchema).default([]),
    }),
  })
  .superRefine((file, ctx) => {
    const check = (items: { id: string }[], field: string) => {
      const seen = new Set<string>();
      items.forEach((it, i) => {
        if (seen.has(it.id))
          ctx.addIssue({
            code: 'custom',
            message: `повторяющийся id «${it.id}»`,
            path: ['lesson', field, i, 'id'],
          });
        seen.add(it.id);
      });
    };
    check(file.lesson.vocabulary, 'vocabulary');
    check(file.lesson.sentences, 'sentences');
    check(file.lesson.exercises, 'exercises');
    check(file.lesson.dialogues, 'dialogues');
    check(file.lesson.grammar, 'grammar');
    const l = file.lesson;
    if (l.vocabulary.length + l.sentences.length + l.exercises.length + l.dialogues.length === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'урок не содержит ни слов, ни предложений, ни упражнений, ни диалогов',
        path: ['lesson'],
      });
    }
  });

export type LessonFile = z.infer<typeof lessonFileSchema>;
export type LessonFileVocabulary = z.infer<typeof vocabularySchema>;

export interface ValidationIssue {
  path: string;
  message: string;
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; issues: ValidationIssue[] };

export function formatPath(path: (string | number)[]): string {
  return (
    path.reduce<string>((acc, p) => (typeof p === 'number' ? `${acc}[${p}]` : acc ? `${acc}.${p}` : p), '') ||
    tr('(корень)', '(root)')
  );
}

const EN_MESSAGES: Record<string, string> = {
  'обязательное поле': 'required field',
  'должно быть строкой': 'must be a string',
  'не может быть пустым': 'cannot be empty',
  'слишком длинный идентификатор': 'identifier is too long',
  'допустимы только латинские буквы, цифры, «-», «_» и «.»':
    'only Latin letters, digits, “-”, “_” and “.” are allowed',
  'должно содержать текст на иврите': 'must contain Hebrew text',
  'нужно минимум 2 варианта': 'at least 2 options are required',
  'не больше 6 вариантов': 'no more than 6 options',
  'предложение должно содержать «___» на месте пропуска':
    'the sentence must contain “___” in place of the gap',
  'неизвестный type упражнения': 'unknown exercise type',
  'answer должен совпадать с одним из options': 'answer must match one of the options',
  'answer должен входить в options': 'answer must be one of the options',
  'startNodeId не найден среди nodes': 'startNodeId not found among nodes',
  'должно быть числом': 'must be a number',
  'должно быть целым': 'must be an integer',
  'от 1 до 90': 'from 1 to 90',
  'урок не содержит ни слов, ни предложений, ни упражнений, ни диалогов':
    'the lesson has no words, sentences, exercises or dialogues',
};

const EN_PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^допустимые значения: (.*)$/, (m) => `allowed values: ${m[1]}`],
  [/^next «(.*)» не найден среди nodes$/, (m) => `next “${m[1]}” not found among nodes`],
  [/^поддерживается только schemaVersion = (.*)$/, (m) => `only schemaVersion = ${m[1]} is supported`],
  [/^повторяющийся id «(.*)»$/, (m) => `duplicate id “${m[1]}”`],
];

/** Translate a (Russian) schema validation message into the active language. */
export function localizeMessage(message: string): string {
  if (getLang() !== 'en') return message;
  const exact = EN_MESSAGES[message];
  if (exact) return exact;
  for (const [re, fn] of EN_PATTERNS) {
    const m = message.match(re);
    if (m) return fn(m);
  }
  return message;
}

export function zodIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((i) => ({ path: formatPath(i.path), message: translateZodMessage(i) }));
}

function translateZodMessage(issue: z.ZodIssue): string {
  if (issue.code === 'invalid_type') {
    if (issue.received === 'undefined') return tr('обязательное поле', 'required field');
    const names: Record<string, string> = {
      string: tr('строкой', 'a string'),
      number: tr('числом', 'a number'),
      array: tr('массивом', 'an array'),
      object: tr('объектом', 'an object'),
      boolean: 'true/false',
    };
    return `${tr('должно быть', 'must be')} ${names[issue.expected] ?? issue.expected}`;
  }
  if (issue.code === 'too_small' && issue.type === 'array')
    return tr(
      `нужно минимум ${String(issue.minimum)} элемент(а)`,
      `at least ${String(issue.minimum)} item(s) required`,
    );
  if (issue.code === 'invalid_union_discriminator')
    return tr('неизвестный type упражнения', 'unknown exercise type');
  if (issue.code === 'unrecognized_keys')
    return tr(`неизвестные поля: ${issue.keys.join(', ')}`, `unknown fields: ${issue.keys.join(', ')}`);
  return localizeMessage(issue.message);
}

/** Parse raw text (JSON) into a validated lesson file. Returns friendly errors in the active language. */
export function parseLessonJson(raw: string): ParseResult<LessonFile> {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    return {
      ok: false,
      issues: [
        {
          path: tr('(файл)', '(file)'),
          message: tr(`некорректный JSON: ${(e as Error).message}`, `invalid JSON: ${(e as Error).message}`),
        },
      ],
    };
  }
  return validateLessonFile(json);
}

export function validateLessonFile(json: unknown): ParseResult<LessonFile> {
  if (json && typeof json === 'object' && !('schemaVersion' in json) && 'lesson' in json) {
    return {
      ok: false,
      issues: [
        {
          path: 'schemaVersion',
          message: tr('обязательное поле (текущая версия — 1)', 'required field (current version is 1)'),
        },
      ],
    };
  }
  const res = lessonFileSchema.safeParse(json);
  return res.success ? { ok: true, data: res.data } : { ok: false, issues: zodIssues(res.error) };
}
