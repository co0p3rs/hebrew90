import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, MessagesSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui';
import { db } from '@/db/database';
import { allDialogues } from '@/db/stats';
import { tr } from '@/i18n';

export function ConversationsPage() {
  const data = useLiveQuery(async () => {
    const [dialogues, attempts] = await Promise.all([
      allDialogues(),
      db.sessions.where('kind').equals('conversation').toArray(),
    ]);
    return { dialogues, done: new Set(attempts.map((s) => s.lessonId)) };
  }, []);
  if (!data) return null;
  return (
    <div className="space-y-6">
      <PageHeader
        title={tr('Разговорная практика', 'Conversation practice')}
        subtitle={tr(
          'Заранее подготовленные ветвящиеся диалоги — без внешнего ИИ. Выбирайте или печатайте ответы и получайте объяснения.',
          'Pre-written branching dialogues — no external AI. Choose or type your replies and get explanations.',
        )}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {data.dialogues.map((d) => (
          <Link
            key={d.id}
            to={`/conversations/${d.id}`}
            className="card flex items-start gap-4 transition hover:-translate-y-0.5 hover:border-brand-300"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
              <MessagesSquare size={22} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-semibold">
                {d.title}
                {data.done.has(d.id) && (
                  <CheckCircle2
                    size={16}
                    className="text-brand-600"
                    aria-label={tr('Пройден', 'Completed')}
                  />
                )}
              </div>
              <p className="muted text-sm">{d.description}</p>
              {d.lessonId && (
                <span className="chip mt-2 bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300">
                  {tr('Из урока', 'From a lesson')}
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
