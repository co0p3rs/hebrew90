import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { tr } from '@/i18n';

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** Hebrew text with correct direction and font. */
export function He({
  children,
  className,
  as: Tag = 'span',
}: {
  children: ReactNode;
  className?: string;
  as?: 'span' | 'p' | 'div' | 'h2';
}) {
  return (
    <Tag lang="he" dir="rtl" className={cn('hebrew', className)}>
      {children}
    </Tag>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="muted mt-1 text-sm sm:text-base">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function ProgressBar({
  value,
  className,
  label,
  tone = 'brand',
}: {
  value: number;
  className?: string;
  label?: string;
  tone?: 'brand' | 'amber';
}) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
      className={cn('h-3 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500 ease-out',
          tone === 'brand' ? 'bg-brand-500' : 'bg-amber-400',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function StatTile({
  icon,
  label,
  value,
  hint,
  tone = 'brand',
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'brand' | 'amber' | 'sky' | 'rose' | 'violet';
}) {
  const tones = {
    brand: 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    sky: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    rose: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
    violet: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
  };
  return (
    <div className="card flex items-center gap-4 p-4">
      <div
        className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', tones[tone])}
        aria-hidden
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="muted truncate text-xs font-medium uppercase tracking-wide">{label}</div>
        <div className="text-xl font-bold leading-tight">{value}</div>
        {hint && <div className="muted truncate text-xs">{hint}</div>}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 py-10 text-center">
      <div
        className="flex h-14 w-14 items-center justify-center rounded-3xl bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-300"
        aria-hidden
      >
        {icon}
      </div>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="muted max-w-md text-sm">{children}</div>}
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const first = node?.querySelector<HTMLElement>('input, textarea, select, button:not([data-close])');
    (first ?? node)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && node) {
        const f = [
          ...node.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        ].filter((el) => !el.hasAttribute('disabled'));
        if (!f.length) return;
        const a = f[0] as HTMLElement;
        const z = f[f.length - 1] as HTMLElement;
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'card max-h-[92vh] w-full animate-slide-up overflow-y-auto rounded-b-none sm:rounded-3xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <button
            data-close
            className="btn-ghost btn-sm -me-2 -mt-1"
            onClick={onClose}
            aria-label={tr('Закрыть', 'Close')}
          >
            <X size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = tr('Подтвердить', 'Confirm'),
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <button className="btn-secondary" onClick={onCancel}>
            {tr('Отмена', 'Cancel')}
          </button>
          <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="muted text-sm leading-relaxed">{children}</div>
    </Modal>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  id: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <label htmlFor={id} className="cursor-pointer">
        <div className="font-medium">{label}</div>
        {description && <div className="muted text-sm">{description}</div>}
      </label>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-1 h-7 w-12 shrink-0 rounded-full transition',
          checked ? 'bg-brand-500' : 'bg-ink-300 dark:bg-ink-700',
        )}
      >
        <span
          className={cn(
            'absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all',
            checked ? 'start-6' : 'start-1',
          )}
        />
      </button>
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-2xl bg-ink-100 p-1 dark:bg-ink-800"
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-xl px-3 py-1.5 text-sm font-medium transition',
            o.value === value
              ? 'bg-white text-ink-900 shadow dark:bg-ink-900 dark:text-white'
              : 'text-ink-600 hover:text-ink-900 dark:text-ink-300',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const HEBREW_RUN = /([֐-׿](?:[֐-׿\s'"׳״־,.?!]*[֐-׿?!])?)/;

/**
 * Text that mixes Russian and Hebrew. Each Hebrew run is isolated (RTL, Hebrew font),
 * so punctuation and word order render correctly inside Russian sentences.
 */
export function Mixed({
  text,
  className,
  hebrewClassName,
}: {
  text: string;
  className?: string;
  hebrewClassName?: string;
}) {
  const parts = text.split(HEBREW_RUN);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <He key={i} className={hebrewClassName}>
            {p}
          </He>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}
