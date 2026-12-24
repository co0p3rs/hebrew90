import { Component, type ErrorInfo, type ReactNode } from 'react';
import { tr } from '@/i18n';

interface State {
  error: Error | null;
}

/** Shows a recovery screen instead of a blank page if a component crashes. Data in IndexedDB is unaffected. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Hebrew90 crashed', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-lg p-6">
        <div className="card space-y-3">
          <h1 className="text-xl font-bold">{tr('Что-то пошло не так', 'Something went wrong')}</h1>
          <p className="muted text-sm">
            {tr(
              'Ваш прогресс сохранён на устройстве. Попробуйте вернуться на главную страницу.',
              'Your progress is saved on this device. Try going back to the home page.',
            )}
          </p>
          <pre className="overflow-auto rounded-xl bg-ink-100 p-3 text-xs dark:bg-ink-800">
            {this.state.error.message}
          </pre>
          <button
            className="btn-primary"
            onClick={() => {
              location.hash = '#/';
              location.reload();
            }}
          >
            {tr('На главную', 'Go home')}
          </button>
        </div>
      </div>
    );
  }
}
