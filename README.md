# Hebrew90 — иврит за 90 дней

A free, personal Hebrew learning web app for Russian speakers in Israel, focused on practical
conversational Hebrew. Learn from **Russian or English** (switchable interface and translations), works offline, installs as a PWA, and keeps **all data on your
device** — no accounts, no server, no paid APIs, no ads, no analytics.

## Features

- **Two languages** — choose «Русский → иврит» or “English → Hebrew” in onboarding or Settings: the interface, translations, Latin/Cyrillic transcriptions, grammar, exercises, dialogues and answer checking all switch. Lesson JSON supports optional `en` fields.
- **Dashboard** — day X/90, daily XP goal, streaks, words learned/due, accuracy, weekly chart, upcoming reviews, recent sessions.
- **Learning path** — 90-day roadmap (3 months, 23 topics). A day becomes available only when a real lesson for it exists.
- **Lesson 1 built in** — «Приветствие и Small Talk»: 31 words with forms, nikud, stress-marked transcription, 8 practice sentences, 5 grammar sections, 18 authored exercises and a branching dialogue.
- **Exercise engine** — multiple choice (he→ru, ru→he), write in Hebrew (on-screen keyboard with 27 letters + physical-key mapping), write in Russian, matching pairs, sentence builder (RTL, alternative word orders), missing word, listening (choose / type, replay, slow mode), masculine/feminine forms, flashcards, branching conversations. Hints, keyboard shortcuts, explanations, session summary, mistake review and "practise mistakes again". No lives/hearts — unlimited practice.
- **Smart Review** — SM-2 spaced repetition per word, mastery levels Новое → Изучаю → Повторяю → Знаю → Освоено, daily review session, weak-word practice, 7-day forecast.
- **Vocabulary** — search (Hebrew, Russian, transcription), filters (category, mastery, favourites), add/edit/delete, word details with review statistics, JSON import/export, practise selected words (mixed, multiple choice, writing, matching, flashcards).
- **Alphabet** — 22 letters + 5 final forms with names, sounds, pronunciation and example words; flashcards; recognition and name quizzes; handwriting canvas with tracing guide, undo and clear. See _Known limitations_ about cursive.
- **Conversations** — 6 built-in scripted dialogues + dialogues from lessons; choose or type answers; feedback, explanations and alternative answers.
- **Gamification** — XP, levels, daily goal, streaks, 14 achievements, personal records, celebration animations. XP is awarded only for real answers and protected against duplicates.
- **Statistics** — study time, exercises, accuracy, XP per day/week/month, vocabulary growth, mastery distribution, activity calendar, hardest words, strongest categories, 90-day progress. Empty states until there is real data.
- **Lesson import** — paste or upload JSON, schema validation with precise Russian error messages, preview, duplicate lesson/word detection with merge/skip/overwrite. Format: [docs/LESSON_FORMAT.md](docs/LESSON_FORMAT.md) (includes a ready prompt for ChatGPT).
- **Optional cloud sync (free)** — progress is synced to a _secret_ GitHub Gist with a token that only has the `gist` permission: on app start, after every session and when the device comes back online. Works across phone and computer; data is merged, never overwritten.
- **Backup & restore** — full JSON backup, validation, merge or replace, reset progress, reset all data (with confirmations).
- **PWA** — installable, offline after first load, safe update prompt that never wipes data.
- Light/dark theme, responsive (sidebar on desktop, bottom navigation on mobile), proper RTL for Hebrew, keyboard accessible.

## Tech stack

React 18 · TypeScript (strict) · Vite 6 · Tailwind CSS 3 · Lucide icons · Dexie (IndexedDB) · React Router (HashRouter) ·
Recharts · Zod · Web Speech API · vite-plugin-pwa · Vitest · Playwright · ESLint · Prettier.
Fonts: Rubik (OFL, via Fontsource — Hebrew + Cyrillic) and Ktav Yad CLM cursive (GPL-2, Culmus). All dependencies are free and open source.

## Local development

Requires Node.js 20+ (CI uses Node 22).

```bash
npm install
npm run dev
```

Open <http://localhost:5173>.

Production build and preview:

```bash
npm run build
npm run preview
```

Quality checks:

```bash
npm run typecheck      # TypeScript
npm run lint           # ESLint
npm test               # unit tests (Vitest)
npx playwright install chromium   # once
npm run test:e2e       # end-to-end tests (Playwright, builds the app)
npm run check          # all of the above + build
```

`npm run icons` regenerates the PNG app icons from `public/icons/icon.svg`.

## Deploy to GitHub Pages (free)

1. Create a **public** GitHub repository (e.g. `hebrew90`) and push this project to the `main` branch.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml`: type check, lint, unit tests, E2E tests, production build
   with `BASE_PATH=/<repo-name>/`, and deployment.
4. The app is published at `https://<your-username>.github.io/<repo-name>/`.

Notes:

- Routing uses `HashRouter` (`…/#/vocabulary`), so no server-side routing is needed.
- If the repository is your user site (`<username>.github.io`), change `BASE_PATH` in the workflow to `/`.
- To build for another sub-path locally: `BASE_PATH=/my-path/ npm run build`.
- No secrets, API keys or paid services are involved.

## Your data

Everything is stored in your browser's IndexedDB on this device only. Browsers may delete site data (clearing
history, private mode, low storage). **Export a backup regularly** (Settings → Резервное копирование) and keep the
file somewhere safe, or turn on **sync via GitHub Gist** (Settings → Синхронизация): create a token with only the
`gist` permission at <https://github.com/settings/tokens/new?scopes=gist&description=Hebrew90%20sync>, paste it into the
app on each device, and progress is kept in a secret gist in your account. The token is stored only in that browser and is
never included in backups or in the gist.

## Adding lessons

Create lessons with ChatGPT (or by hand) using [docs/LESSON_FORMAT.md](docs/LESSON_FORMAT.md) and the template
downloadable from the **Импорт уроков** page, then import them in the app. Re-importing a lesson with the same id
updates it without losing progress.

## Known limitations

- **Handwriting** is never auto-recognised on the practice canvas — you compare with the cursive sample
  (font: Ktav Yad CLM, GPL-2, see [docs/HANDWRITING.md](docs/HANDWRITING.md)).
- **Pronunciation** uses the browser's Web Speech API. Quality depends on the installed Hebrew voice; without a
  he-IL voice, listening exercises are disabled (no fake fallback voice).
- **Conversations** are scripted. Typed answers are accepted only if they match a scripted response.
- **Built-in dialogues** address the learner in the masculine form, matching Lesson 1.
- **Sync** is optional and goes through your own GitHub Gist. The per-answer history is not uploaded (only progress,
  vocabulary, lessons, sessions, daily activity, achievements and settings). If you study on two devices on the same day
  before they sync, that day's activity chart keeps the larger of the two values.

## Documentation

- [docs/LESSON_FORMAT.md](docs/LESSON_FORMAT.md) — lesson JSON schema and ChatGPT prompt
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — architecture, data model, SM-2, XP rules, testing
- [docs/HANDWRITING.md](docs/HANDWRITING.md) — cursive font, licence and limitations

## License

MIT for the code (see `LICENSE`). Rubik font: SIL Open Font License 1.1. Ktav Yad CLM font: GNU GPL v2 (source and licence in `third_party/ktav-yad-clm/`).
