import { Fragment, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { FeedbackProvider } from '@/components/Feedback';
import { ensureSeeded } from '@/db/seed';
import { setLang, tr } from '@/i18n';
import { SpeechProvider } from '@/hooks/useSpeech';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { ErrorBoundary } from './ErrorBoundary';
import { Layout } from './Layout';
import { SyncManager } from './SyncManager';
import { UpdatePrompt } from './UpdatePrompt';

const AchievementsPage = lazy(() =>
  import('@/features/achievements/AchievementsPage').then((m) => ({ default: m.AchievementsPage })),
);
const AlphabetPage = lazy(() =>
  import('@/features/alphabet/AlphabetPage').then((m) => ({ default: m.AlphabetPage })),
);
const ConversationPlayer = lazy(() =>
  import('@/features/conversations/ConversationPlayer').then((m) => ({ default: m.ConversationPlayer })),
);
const ConversationsPage = lazy(() =>
  import('@/features/conversations/ConversationsPage').then((m) => ({ default: m.ConversationsPage })),
);
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const SessionPage = lazy(() =>
  import('@/features/exercises/SessionPage').then((m) => ({ default: m.SessionPage })),
);
const ImportPage = lazy(() =>
  import('@/features/import/ImportPage').then((m) => ({ default: m.ImportPage })),
);
const LessonPage = lazy(() =>
  import('@/features/lessons/LessonPage').then((m) => ({ default: m.LessonPage })),
);
const PathPage = lazy(() => import('@/features/path/PathPage').then((m) => ({ default: m.PathPage })));
const FlashcardsPage = lazy(() =>
  import('@/features/review/FlashcardsPage').then((m) => ({ default: m.FlashcardsPage })),
);
const ReviewPage = lazy(() =>
  import('@/features/review/ReviewPage').then((m) => ({ default: m.ReviewPage })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const StatisticsPage = lazy(() =>
  import('@/features/statistics/StatisticsPage').then((m) => ({ default: m.StatisticsPage })),
);
const VocabularyPage = lazy(() =>
  import('@/features/vocabulary/VocabularyPage').then((m) => ({ default: m.VocabularyPage })),
);

/** Remount full-screen activities when their URL changes, so a new session never reuses stale state. */
function Keyed({ children }: { children: (key: string) => ReactNode }) {
  const location = useLocation();
  return <>{children(location.pathname + location.search)}</>;
}

function PageFallback() {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center"
      role="status"
      aria-label={tr('Загрузка', 'Loading')}
    >
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
    </div>
  );
}

/** Applies the chosen language and remounts the UI when it changes, so every text re-renders. */
function LanguageGate({ children }: { children: ReactNode }) {
  const settings = useSettings();
  setLang(settings.language);
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);
  return <Fragment key={settings.language}>{children}</Fragment>;
}

function ThemeSync() {
  const settings = useSettings();
  useTheme(settings.theme);
  return null;
}

export function App() {
  const [state, setState] = useState<'loading' | 'ready' | { error: string }>('loading');

  useEffect(() => {
    ensureSeeded()
      .then(() => setState('ready'))
      .catch((e: unknown) => setState({ error: e instanceof Error ? e.message : String(e) }));
  }, []);

  if (state === 'loading') {
    return (
      <div
        className="flex min-h-dvh items-center justify-center"
        role="status"
        aria-label={tr('Загрузка', 'Loading')}
      >
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
      </div>
    );
  }
  if (typeof state === 'object') {
    return (
      <div className="mx-auto max-w-lg p-6">
        <div className="card space-y-3">
          <h1 className="text-xl font-bold">
            {tr('Не удалось открыть локальную базу данных', 'Could not open the local database')}
          </h1>
          <p className="muted text-sm">
            {tr(
              'Hebrew90 хранит данные в IndexedDB вашего браузера. Возможно, браузер работает в приватном режиме или хранилище отключено в настройках.',
              'Hebrew90 stores its data in your browser’s IndexedDB. The browser may be in private mode, or storage may be disabled in its settings.',
            )}
          </p>
          <pre className="overflow-auto rounded-xl bg-ink-100 p-3 text-xs dark:bg-ink-800">{state.error}</pre>
          <button className="btn-primary" onClick={() => location.reload()}>
            {tr('Попробовать снова', 'Try again')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <FeedbackProvider>
        <SpeechProvider>
          <ThemeSync />
          <UpdatePrompt />
          <SyncManager />
          <LanguageGate>
            <HashRouter>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route
                    path="/session/:mode/:id?"
                    element={<Keyed>{(k) => <SessionPage key={k} />}</Keyed>}
                  />
                  <Route path="/flashcards" element={<Keyed>{(k) => <FlashcardsPage key={k} />}</Keyed>} />
                  <Route
                    path="/conversations/:id"
                    element={<Keyed>{(k) => <ConversationPlayer key={k} />}</Keyed>}
                  />
                  <Route element={<Layout />}>
                    <Route index element={<DashboardPage />} />
                    <Route path="/path" element={<PathPage />} />
                    <Route path="/lesson/:id" element={<LessonPage />} />
                    <Route path="/vocabulary" element={<VocabularyPage />} />
                    <Route path="/review" element={<ReviewPage />} />
                    <Route path="/alphabet" element={<AlphabetPage />} />
                    <Route path="/conversations" element={<ConversationsPage />} />
                    <Route path="/stats" element={<StatisticsPage />} />
                    <Route path="/achievements" element={<AchievementsPage />} />
                    <Route path="/import" element={<ImportPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
              </Suspense>
            </HashRouter>
          </LanguageGate>
        </SpeechProvider>
      </FeedbackProvider>
    </ErrorBoundary>
  );
}
