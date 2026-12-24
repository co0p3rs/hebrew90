# Lesson JSON format (schemaVersion 1)

Hebrew90 imports lessons as JSON files. Everything is validated locally in the browser on the
**Импорт уроков** page; errors are shown with the exact field path (for example
`lesson.vocabulary[3].hebrew — обязательное поле`).

- Complete reference lesson: [`public/examples/lesson-001.json`](../public/examples/lesson-001.json) (the built-in Lesson 1).
- Compact template with every field and exercise type: [`public/examples/lesson-template.json`](../public/examples/lesson-template.json).
- Both files can be downloaded from the Import page.

## Top level

```json
{
  "schemaVersion": 1,
  "lesson": { ... }
}
```

`schemaVersion` is required. Files with a different version are rejected; when the format changes,
the version will be bumped and the app will document how to migrate.

## `lesson`

| Field            | Type         | Required | Notes                                                                                                   |
| ---------------- | ------------ | -------- | ------------------------------------------------------------------------------------------------------- |
| `id`             | string       | ✓        | Stable id, Latin letters/digits/`-_.` (e.g. `lesson-002`). Re-importing the same id updates the lesson. |
| `day`            | integer 1–90 | ✓        | Day in the 90-day roadmap. Several lessons may share a day.                                             |
| `title`          | string       | ✓        | Russian title.                                                                                          |
| `description`    | string       |          |                                                                                                         |
| `topic`          | string       |          | Free text, e.g. «Числа».                                                                                |
| `contentVersion` | integer ≥ 1  |          | Increase when you publish a corrected version of the same lesson. Default 1.                            |
| `grammar`        | array        |          | See below.                                                                                              |
| `vocabulary`     | array        |          | See below.                                                                                              |
| `sentences`      | array        |          | Practice sentences (used for sentence builder, translation, missing-word and listening).                |
| `exercises`      | array        |          | Hand-written exercises (8 types).                                                                       |
| `dialogues`      | array        |          | Branching conversations.                                                                                |

A lesson must contain at least one word, sentence, exercise or dialogue.
All `id`s inside a lesson must be unique within their list.

### Vocabulary item

```json
{
  "id": "word-tired",
  "hebrew": "עייף",
  "hebrewNikud": "עָיֵף",
  "transcription": "Ае́ф",
  "translation": "Уставший",
  "acceptedTranslations": ["уставший", "устал"],
  "partOfSpeech": "adjective",
  "category": "Состояние",
  "forms": {
    "masculine": { "hebrew": "עייף", "transcription": "Ае́ф" },
    "feminine": { "hebrew": "עייפה", "transcription": "Аефа́" },
    "masculinePlural": { "hebrew": "עייפים", "transcription": "Аефи́м" },
    "femininePlural": { "hebrew": "עייפות", "transcription": "Аефо́т" }
  },
  "examples": [
    { "hebrew": "אני קצת עייף", "transcription": "Ани́ кцат ае́ф", "translation": "Я немного устал" }
  ],
  "notes": "optional explanation"
}
```

- `hebrew` — plain spelling without nikud (full/plene spelling as used in Israel). Answers are checked against this.
- `hebrewNikud` — optional vowelised spelling (shown when «Показывать огласовки» is on).
- `transcription` — Russian letters with a stress mark (U+0301, e.g. `а́`).
- `acceptedTranslations` — every Russian answer that should be accepted in typing exercises.
  Text in parentheses is ignored when checking (`"Ты (к мужчине)"` accepts «ты»), and comma-separated
  parts are accepted separately (`"Нет, не"` accepts «нет» and «не»).
- `partOfSpeech` — one of `noun, verb, adjective, adverb, pronoun, conjunction, preposition, particle, interjection, numeral, phrase, other`.
- `forms` — optional `masculine`, `feminine`, `masculinePlural`, `femininePlural`, `plural`. When both masculine
  and feminine exist, the app generates gender exercises automatically.

**Stable ids matter.** Learning progress is stored per word id. Reuse the same id for the same word in later
lessons (e.g. always `word-coffee`). If a new lesson contains a word whose id _or_ Hebrew text already exists,
the import page lets you **merge**, **skip** or **overwrite** — progress is never lost.

### Grammar section

```json
{ "id": "g-gender", "title": "Мужской и женский род", "explanation": "Текст.\nНовая строка = новый абзац.", "examples": [ ... ] }
```

### Sentence

```json
{
  "id": "s-002-1",
  "hebrew": "אני עסוק מאוד היום",
  "transcription": "Ани́ асу́к мео́д айо́м",
  "translation": "Я сегодня очень занят",
  "acceptedTranslations": ["я очень занят сегодня"],
  "alternativeHebrew": ["היום אני עסוק מאוד"]
}
```

`alternativeHebrew` lists other correct word orders for the sentence builder.

### Exercises

Every exercise has `id`, `type`, optional `hint` and optional `explanation`.

| `type`                 | Fields                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `choice`               | `prompt`, `promptLang` (`he`/`ru`), `options` (2–6), `optionsLang` (`he`/`ru`), `answer` (must be one of `options`)      |
| `translate-to-hebrew`  | `prompt` (Russian), `answers` (Hebrew, ≥1)                                                                               |
| `translate-to-russian` | `prompt` (Hebrew), optional `transcription`, `answers` (Russian, ≥1)                                                     |
| `sentence-builder`     | `prompt` (Russian), `answers` (Hebrew sentences, ≥1), optional `extraTiles` (distractor words)                           |
| `missing-word`         | `sentence` (Hebrew with `___`), `translation`, `answer`, optional `options` (if omitted, the learner types the word)     |
| `gender-form`          | `situation` (Russian description), `options` (Hebrew), `answer`                                                          |
| `listening`            | `text` (Hebrew to be spoken), `translation`, `mode`: `type` (write what you hear) or `choose-translation` with `options` |
| `matching`             | `pairs`: 2–8 `{ "hebrew", "russian" }`                                                                                   |

Listening exercises are skipped automatically on devices without a Hebrew (he-IL) voice.

### Dialogue

```json
{
  "id": "dlg-002-cafe",
  "title": "В кафе",
  "description": "…",
  "setting": "…",
  "startNodeId": "n1",
  "nodes": [
    {
      "id": "n1",
      "speaker": "Бариста",
      "hebrew": "…",
      "transcription": "…",
      "translation": "…",
      "responses": [
        {
          "id": "r1",
          "hebrew": "…",
          "transcription": "…",
          "translation": "…",
          "quality": "best",
          "feedback": "…",
          "next": "n2"
        },
        {
          "id": "r2",
          "hebrew": "…",
          "transcription": "…",
          "translation": "…",
          "quality": "wrong",
          "feedback": "…",
          "next": null
        }
      ]
    }
  ]
}
```

- `quality`: `best`, `good` (accepted) or `wrong` (explained, learner stays on the same line and tries again).
- `next`: id of the next node, or `null` to finish the dialogue (for accepted answers).
- Every `next` must reference an existing node; every node should have at least one non-`wrong` response.
- The learner can also type an answer; it is accepted if it matches one of the responses (nikud and
  punctuation ignored).

## English version (optional `en` fields)

Hebrew90 can be used in Russian or in English (Settings → Язык / Language). Any object that contains
learner-language text may carry an `en` object with the English version of those fields. Russian fields stay the
base; in English mode the `en` values are used instead. Hebrew fields are shared and are never repeated.

| Object                     | `en` fields                                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `lesson`                   | `title`, `description`, `topic`                                                                                              |
| vocabulary item            | `transcription` (Latin, with stress: `ayéf`), `translation`, `acceptedTranslations`, `category`, `notes`                     |
| form (`forms.masculine` …) | `transcription`                                                                                                              |
| example / grammar example  | `transcription`, `translation`                                                                                               |
| grammar section            | `title`, `explanation`                                                                                                       |
| sentence                   | `transcription`, `translation`, `acceptedTranslations`, `notes`                                                              |
| exercise                   | any of `prompt`, `options`, `answer`, `answers`, `situation`, `translation`, `transcription`, `hint`, `explanation`, `pairs` |
| dialogue                   | `title`, `description`, `setting`                                                                                            |
| dialogue node              | `speaker`, `transcription`, `translation`                                                                                    |
| dialogue response          | `transcription`, `translation`, `feedback`                                                                                   |

```json
{
  "id": "word-tired",
  "hebrew": "עייף",
  "transcription": "Ае́ф",
  "translation": "Уставший",
  "acceptedTranslations": ["уставший", "устал"],
  "en": { "transcription": "Ayéf", "translation": "Tired", "acceptedTranslations": ["tired"] },
  "forms": {
    "masculine": { "hebrew": "עייף", "transcription": "Ае́ф", "en": { "transcription": "Ayéf" } },
    "feminine": { "hebrew": "עייפה", "transcription": "Аефа́", "en": { "transcription": "Ayefá" } }
  }
}
```

For exercises with options (`choice`, `listening`), give the full English `options` list and the English `answer`
(or `translation` for listening). For `matching`, give English `pairs` (the field is still called `russian` — it means
“the learner's language”). Lessons without `en` still work in English mode: the Russian text is shown with a notice.
Latin transcription convention: `kh` for ח/כ, `ts` for צ, `'` between vowels for א/ע, an acute accent on the stressed vowel.

## Prompt for ChatGPT

Attach `lesson-template.json` (or paste it) and use a prompt like:

> Ты — опытный преподаватель иврита для русскоязычных взрослых в Израиле. Создай урок для приложения
> Hebrew90 на тему «<ТЕМА>», день <N> из 90. Уровень: начинающий, цель — разговорный иврит.
> Верни **только валидный JSON** строго по схеме из приложенного шаблона (schemaVersion 1), без комментариев.
> Требования:
>
> - 12–20 слов; `hebrew` без огласовок (полное написание), `hebrewNikud` с огласовками;
> - транскрипция русскими буквами со знаком ударения (´), перевод на русский и все допустимые варианты перевода в `acceptedTranslations`;
> - для прилагательных и глаголов настоящего времени укажи `forms` (м.р., ж.р., мн.ч.);
> - стабильные `id` слов вида `word-<english>`; если слово уже встречалось (например, `word-coffee`), используй тот же id;
> - 6–10 предложений для практики с вариантами порядка слов в `alternativeHebrew`;
> - 2–4 раздела грамматики с примерами;
> - 10–15 упражнений разных типов (choice, translate-to-hebrew, translate-to-russian, sentence-builder, missing-word, gender-form, listening, matching);
> - 1 ветвящийся диалог из 3–5 реплик с вариантами `best`, `good`, `wrong` и объяснениями;
> - для всех русских текстовых полей добавь английскую версию в объекте `en` (см. раздел «English version»): перевод, варианты перевода, латинская транскрипция с ударением (например `ayéf`), грамматика, упражнения и диалоги;
> - проверь орфографию иврита, род, ударения и переводы; не выдумывай слов.

Then paste the answer into **Импорт уроков → Проверить**. If the validator reports errors, paste them back to
ChatGPT and ask it to fix only those fields.
