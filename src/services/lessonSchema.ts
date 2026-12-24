import { z } from 'zod';
import { containsHebrew } from '@/utils/hebrew';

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

const wordFormSchema = z.object({
  hebrew: hebrewText,
  hebrewNikud: optionalText,
  transcription: text,
});

const exampleSchema = z.object({
  hebrew: hebrewText,
  hebrewNikud: optionalText,
  transcription: text,
  translation: text,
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
});

const grammarSchema = z.object({
  id,
  title: text,
  explanation: text,
  examples: z.array(exampleSchema).default([]),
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
});

const exerciseBase = { id, hint: optionalText, explanation: optionalText };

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
});

const nodeSchema = z.object({
  id,
  speaker: text,
  hebrew: hebrewText,
  transcription: text,
  translation: text,
  responses: z.array(responseSchema).default([]),
});

export const dialogueSchema = z
  .object({
    id,
    title: text,
    description: text,
    setting: text,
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
    '(корень)'
  );
}

export function zodIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((i) => ({ path: formatPath(i.path), message: translateZodMessage(i) }));
}

function translateZodMessage(issue: z.ZodIssue): string {
  if (issue.code === 'invalid_type') {
    if (issue.received === 'undefined') return 'обязательное поле';
    const names: Record<string, string> = {
      string: 'строкой',
      number: 'числом',
      array: 'массивом',
      object: 'объектом',
      boolean: 'true/false',
    };
    return `должно быть ${names[issue.expected] ?? issue.expected}`;
  }
  if (issue.code === 'too_small' && issue.type === 'array')
    return `нужно минимум ${String(issue.minimum)} элемент(а)`;
  if (issue.code === 'invalid_union_discriminator') return 'неизвестный type упражнения';
  if (issue.code === 'unrecognized_keys') return `неизвестные поля: ${issue.keys.join(', ')}`;
  return issue.message;
}

/** Parse raw text (JSON) into a validated lesson file. Returns friendly Russian errors. */
export function parseLessonJson(raw: string): ParseResult<LessonFile> {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    return { ok: false, issues: [{ path: '(файл)', message: `некорректный JSON: ${(e as Error).message}` }] };
  }
  return validateLessonFile(json);
}

export function validateLessonFile(json: unknown): ParseResult<LessonFile> {
  if (json && typeof json === 'object' && !('schemaVersion' in json) && 'lesson' in json) {
    return {
      ok: false,
      issues: [{ path: 'schemaVersion', message: 'обязательное поле (текущая версия — 1)' }],
    };
  }
  const res = lessonFileSchema.safeParse(json);
  return res.success ? { ok: true, data: res.data } : { ok: false, issues: zodIssues(res.error) };
}
