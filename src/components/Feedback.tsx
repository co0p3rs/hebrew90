import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Trophy, X } from 'lucide-react';
import { tr } from '@/i18n';
import { achievementText, type AchievementDef } from '@/services/achievements';
import { cn } from './ui';

interface Toast {
  id: number;
  title: string;
  body?: string;
  tone: 'success' | 'error' | 'info' | 'achievement';
}

interface FeedbackApi {
  toast: (t: Omit<Toast, 'id'>) => void;
  celebrate: () => void;
  announceAchievements: (list: AchievementDef[]) => void;
}

const Ctx = createContext<FeedbackApi | null>(null);
let nextId = 1;

const COLORS = ['#16bd5b', '#3dd87b', '#facc15', '#38bdf8', '#f472b6', '#a78bfa'];

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confetti, setConfetti] = useState(0);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (t: Omit<Toast, 'id'>) => {
      const id = nextId++;
      setToasts((list) => [...list.slice(-3), { ...t, id }]);
      setTimeout(() => dismiss(id), t.tone === 'error' ? 7000 : 4500);
    },
    [dismiss],
  );
  const celebrate = useCallback(() => {
    setConfetti((c) => c + 1);
    setTimeout(() => setConfetti(0), 3000);
  }, []);
  const announceAchievements = useCallback(
    (list: AchievementDef[]) => {
      if (!list.length) return;
      celebrate();
      list.forEach((a) => {
        const { title, description } = achievementText(a);
        toast({
          tone: 'achievement',
          title: tr(`Достижение: ${title}`, `Achievement: ${title}`),
          body: description,
        });
      });
    },
    [celebrate, toast],
  );

  const api = useMemo(
    () => ({ toast, celebrate, announceAchievements }),
    [toast, celebrate, announceAchievements],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex w-full max-w-md animate-pop-in items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg',
              t.tone === 'success' &&
                'border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-100',
              t.tone === 'error' &&
                'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100',
              t.tone === 'info' &&
                'border-ink-200 bg-white text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-50',
              t.tone === 'achievement' &&
                'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100',
            )}
          >
            {t.tone === 'achievement' && <Trophy className="mt-0.5 shrink-0" size={18} aria-hidden />}
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{t.title}</div>
              {t.body && <div className="text-sm opacity-80">{t.body}</div>}
            </div>
            <button
              className="opacity-60 hover:opacity-100"
              onClick={() => dismiss(t.id)}
              aria-label={tr('Закрыть уведомление', 'Dismiss notification')}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      {confetti > 0 && (
        <div key={confetti} className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden>
          {Array.from({ length: 48 }, (_, i) => (
            <span
              key={i}
              className="absolute top-0 block h-3 w-2 animate-confetti rounded-sm"
              style={{
                left: `${(i * 37) % 100}%`,
                background: COLORS[i % COLORS.length],
                animationDelay: `${(i % 12) * 0.08}s`,
                transform: `rotate(${i * 23}deg)`,
              }}
            />
          ))}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useFeedback(): FeedbackApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider');
  return ctx;
}
