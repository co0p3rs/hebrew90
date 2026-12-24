import {
  BarChart3,
  BookOpen,
  FileUp,
  Home,
  Languages,
  Map,
  MessagesSquare,
  MoreHorizontal,
  Repeat,
  Settings,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { cn } from '@/components/ui';
import { useOnline } from '@/hooks/useOnline';
import { useOverview } from '@/hooks/useOverview';
import { tr, trPlural } from '@/i18n';

const nav = () => [
  { to: '/', label: tr('Главная', 'Home'), icon: Home, end: true },
  { to: '/path', label: tr('Путь', 'Path'), icon: Map },
  { to: '/review', label: tr('Повторение', 'Review'), icon: Repeat },
  { to: '/vocabulary', label: tr('Словарь', 'Vocabulary'), icon: BookOpen },
  { to: '/alphabet', label: tr('Алфавит', 'Alphabet'), icon: Languages },
  { to: '/conversations', label: tr('Диалоги', 'Dialogues'), icon: MessagesSquare },
  { to: '/stats', label: tr('Статистика', 'Statistics'), icon: BarChart3 },
  { to: '/achievements', label: tr('Достижения', 'Achievements'), icon: Trophy },
  { to: '/import', label: tr('Импорт уроков', 'Import lessons'), icon: FileUp },
  { to: '/settings', label: tr('Настройки', 'Settings'), icon: Settings },
];

const MOBILE_MAIN = ['/', '/path', '/review', '/vocabulary'];

export function Layout() {
  const online = useOnline();
  const overview = useOverview();
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    setMoreOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const due = overview?.wordsDue ?? 0;
  const NAV = nav();

  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-white focus:p-3"
      >
        {tr('Перейти к содержимому', 'Skip to content')}
      </a>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-e border-ink-100 bg-white px-4 py-6 dark:border-ink-800 dark:bg-ink-900 lg:flex">
        <div className="mb-8 px-2">
          <Logo />
        </div>
        <nav aria-label={tr('Основная навигация', 'Main navigation')} className="flex flex-1 flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                    : 'text-ink-600 hover:bg-ink-50 dark:text-ink-300 dark:hover:bg-ink-800',
                )
              }
            >
              <Icon size={20} aria-hidden />
              <span className="flex-1">{label}</span>
              {to === '/review' && due > 0 && (
                <span className="chip bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                  {due}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <p className="muted px-2 text-xs">
          {tr('Данные хранятся только на этом устройстве.', 'Your data is stored only on this device.')}
        </p>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink-100 bg-white/90 px-4 py-3 backdrop-blur dark:border-ink-800 dark:bg-ink-900/90 lg:hidden">
          <Logo />
          {overview && (
            <div className="flex items-center gap-3 text-sm font-semibold">
              <span title={tr('Серия дней', 'Day streak')} className="text-orange-600 dark:text-orange-400">
                🔥 {overview.currentStreak}
              </span>
              <span title={tr('Всего XP', 'Total XP')} className="text-amber-600 dark:text-amber-400">
                ⚡ {overview.totalXp}
              </span>
            </div>
          )}
        </header>
        {!online && (
          <div
            className="flex items-center justify-center gap-2 bg-ink-800 px-4 py-1.5 text-xs text-white"
            role="status"
          >
            <WifiOff size={14} />{' '}
            {tr('Офлайн-режим — обучение продолжает работать', 'Offline mode — learning still works')}
          </div>
        )}
        <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-10">
          <Suspense
            fallback={
              <div
                className="flex min-h-[40vh] items-center justify-center"
                role="status"
                aria-label={tr('Загрузка', 'Loading')}
              >
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <nav
        aria-label={tr('Нижняя навигация', 'Bottom navigation')}
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 backdrop-blur dark:border-ink-800 dark:bg-ink-900/95 lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.filter((n) => MOBILE_MAIN.includes(n.to)).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium',
                  isActive ? 'text-brand-600 dark:text-brand-400' : 'text-ink-500 dark:text-ink-400',
                )
              }
            >
              <Icon size={22} aria-hidden />
              {label}
              {to === '/review' && due > 0 && (
                <span
                  className="absolute right-1/4 top-1.5 h-2 w-2 rounded-full bg-amber-500"
                  aria-label={tr(
                    `${due} слов к повторению`,
                    `${due} ${trPlural(due, ['слово', 'слова', 'слов'], ['word', 'words'])} due for review`,
                  )}
                />
              )}
            </NavLink>
          ))}
          <button
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-ink-500 dark:text-ink-400"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
          >
            <MoreHorizontal size={22} aria-hidden />
            {tr('Ещё', 'More')}
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-950/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tr('Другие разделы', 'Other sections')}
            className="safe-bottom absolute inset-x-0 bottom-0 animate-slide-up rounded-t-3xl bg-white p-4 dark:bg-ink-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold">{tr('Разделы', 'Sections')}</span>
              <button
                className="btn-ghost btn-sm"
                onClick={() => setMoreOpen(false)}
                aria-label={tr('Закрыть', 'Close')}
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {NAV.filter((n) => !MOBILE_MAIN.includes(n.to)).map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className="flex flex-col items-center gap-1 rounded-2xl bg-ink-50 p-3 text-center text-xs font-medium dark:bg-ink-850"
                >
                  <Icon size={22} className="text-brand-600" aria-hidden />
                  {label}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
