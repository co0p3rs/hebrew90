# Architecture

Hebrew90 is a static single-page app. There is no backend: all data lives in the browser's
IndexedDB, and the whole app (code, fonts, icons, built-in content) is precached by a service worker.

```
src/
├── app/            App shell: router (HashRouter), layout (sidebar / bottom nav), PWA update prompt, error boundary
├── components/     Design system: UI primitives, Hebrew input + on-screen keyboard, speak button, toasts/confetti
├── data/           Built-in content: lesson-001.json, conversations, alphabet, 90-day roadmap
├── db/             Dexie database, seeding, progress, stats, lessons, vocabulary, backup
├── features/       One folder per screen (dashboard, path, lessons, exercises, review, vocabulary,
│                   alphabet, conversations, statistics, achievements, import, settings)
│   └── exercises/engine/   Pure question model + generators (unit-tested)
├── hooks/          Settings, speech (Web Speech API), theme, overview stats, cursive font loader
├── services/       Pure domain logic: answer checking, SM-2, XP/streaks, achievements, lesson schema/import, backup rules
├── types/          Domain types
└── utils/          Dates (local calendar), Hebrew/Russian normalisation, RNG, downloads
```

## Data model (IndexedDB, Dexie)

| Table            | Key                            | Purpose                                                                                                       |
| ---------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `settings`       | `id` (`"user"`)                | Name, daily goal, theme, speech rate, display & exercise preferences, program start date                      |
| `vocabulary`     | `id`                           | Word content (Hebrew, nikud, transcription, translations, forms, examples, category, lesson links, favourite) |
| `reviews`        | `wordId`                       | SM-2 state per word (ease, interval, repetitions, lapses, counts, last/next review, first learned)            |
| `lessons`        | `id`                           | Lesson content (grammar, sentences, authored exercises, dialogues, word ids)                                  |
| `lessonProgress` | `lessonId`                     | Started/completed, times completed, best accuracy, first-completion bonus flag                                |
| `attempts`       | `id` = `sessionId:questionKey` | Every answer (idempotent key prevents duplicates)                                                             |
| `sessions`       | `id`                           | Finished sessions with XP and bonuses (idempotent: a session id is recorded once)                             |
| `dailyActivity`  | `date` (`YYYY-MM-DD`, local)   | XP, exercises, correct/incorrect, study seconds, sessions per day                                             |
| `achievements`   | `id`                           | Unlock dates                                                                                                  |
| `letterStats`    | `letter`                       | Alphabet quiz results                                                                                         |
| `meta`           | `key`                          | Seed version, creation date, last backup                                                                      |

Content and progress are deliberately separate: re-importing or re-seeding a lesson updates `vocabulary`/`lessons`
but never touches `reviews`, `lessonProgress` or activity. Words edited by the user (`userEdited`) are not
overwritten when built-in content is updated.

**Migrations.** The schema is declared with `db.version(1).stores(...)`. Future changes add `db.version(2)` with an
`upgrade()` function; existing data is migrated in place, never reset. Built-in content has its own `SEED_VERSION`.

**Transactions.** Every multi-table write (answer recording, session completion, lesson import, word deletion,
backup restore, resets) runs in a single Dexie transaction.

## XP and duplicate protection

- Correct answer: 10 XP (5 with a hint or on a re-asked mistake); wrong answers: 0.
- Session complete: +5; perfect session: +20; first completion of a lesson: +50 (once per lesson, ever);
  completed dialogue: +15; flashcards: 5 per known card, 1 per unknown.
- Attempts are keyed `sessionId:questionId`, so double submits cannot add XP twice.
- `completeSession` is idempotent: if the session id exists, the stored result is returned and no bonus is added.
- Refreshing mid-session keeps the XP of answers already given; the abandoned session simply gets no completion bonus.
- Study time is the sum of per-answer durations, each capped at 120 s so an idle tab does not inflate statistics.

## Spaced repetition (SM-2)

See `src/services/srs.ts` (fully documented and unit-tested):

- Quality 0–5. Fail (`q < 3`): repetitions → 0, interval → 0, due again in 10 minutes, lapse counted.
- Pass: interval 1 day → 6 days → `round(interval × EF)`.
- EF' = EF + (0.1 − (5−q)(0.08 + (5−q)·0.02)), minimum 1.3.
- Mapping: flashcards «Не знаю» 1 / «Сложно» 3 / «Знаю» 4 / «Легко» 5; exercises: wrong 1, with hint 3,
  recognition 4, production (typing, sentence building) 5. Each word is graded once per session.
- Mastery: Новое (never answered) → Изучаю (≤1 repetition) → Повторяю (< 7 days) → Знаю (< 21 days) → Освоено.

## Exercise engine

`features/exercises/engine` turns words, sentences and authored exercises into four runtime question kinds
(`choice`, `type`, `matching`, `builder`). Exercise type is chosen by mastery: new words get recognition
(multiple choice), later words get production (typing Hebrew/Russian), listening and gender forms.
Distractors never share a translation or spelling with the answer. Questions are shuffled so the same word is not
asked twice in a row; wrong answers are re-asked once at the end of the session.

`ExerciseSession` is the shared runner (progress bar, counter, XP, check/continue, hints, keyboard shortcuts,
feedback, explanations, summary, "practise mistakes again"). Lessons, reviews, practice, mistakes and
alphabet quizzes all use it.

## Answer checking

- Hebrew: nikud, cantillation, punctuation and spacing ignored; letters must match exactly
  (כ≠ק, ת≠ט, ס≠ש). A regular letter written where a final form belongs (צריכ for צריך) is accepted with a note.
- Russian: case, ё/е, stress marks and punctuation ignored; comma-separated and parenthesised variants handled;
  one-letter typo tolerated for answers of 5+ letters (with a note).

## Speech

`hooks/useSpeech` uses only voices whose language is `he`/`iw`. Without one, listening exercises are not generated,
speak buttons show a disabled icon with an explanation, and Settings explains how to install a Hebrew voice.

## Optional sync (GitHub Gist)

- `services/gistApi.ts` — minimal client for `api.github.com` (validate token, find/create/read/update a secret gist
  with one file, `hebrew90-progress.json`). Errors are typed (`auth`, `scope`, `network`, `format`).
- `services/syncConfig.ts` — token, login and gist id in `localStorage` (deliberately _not_ in IndexedDB, so they are
  never part of backups or of the synced file).
- `db/sync.ts` — `syncNow()`: download → validate → merge into IndexedDB with the backup merge rules → upload the
  merged state. Per-answer `attempts` and device-specific meta are not uploaded. A fresh device adopts the remote
  profile (name, goal, start date). Concurrent calls share one run.
- `app/SyncManager.tsx` — runs sync on start, when the device comes online, and a few seconds after sessions,
  lesson imports or vocabulary edits.

## PWA

`vite-plugin-pwa` (Workbox `generateSW`) precaches all built files (JS chunks, CSS, Rubik font files, icons,
example JSON). Updates use `registerType: 'prompt'`: the app shows «Доступна новая версия» and only reloads when the
user agrees, so a lesson is never interrupted. IndexedDB is not touched by service-worker updates.

## Testing

- Unit (Vitest + fake-indexeddb, each DB test uses a fresh database): normalisation, answer validation, SM-2, XP,
  streaks, levels, achievements, lesson schema validation, import duplicate handling, backup validation and merge
  rules, seeding, idempotent progress, backup round-trip, question generation, built-in content validity.
- E2E (Playwright, production build with its own DB name, a fresh browser context per test): onboarding, full lesson,
  multiple choice, Hebrew typing (on-screen and physical keyboard), matching, dialogue, refresh persistence,
  lesson import, backup export/restore, mobile navigation, offline mode.
