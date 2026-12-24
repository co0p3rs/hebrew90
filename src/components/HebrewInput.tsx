import { Delete, Keyboard, Space } from 'lucide-react';
import { forwardRef, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react';
import { tr } from '@/i18n';
import { HEBREW_KEYBOARD_ROWS, PHYSICAL_KEY_TO_HEBREW } from '@/utils/hebrew';
import { cn } from './ui';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  disabled?: boolean;
  showKeyboard: boolean;
  mapPhysical: boolean;
  placeholder?: string;
  ariaLabel: string;
  autoFocus?: boolean;
  className?: string;
  tone?: 'neutral' | 'correct' | 'wrong';
}

export interface HebrewInputHandle {
  focus: () => void;
}

/**
 * Hebrew text input with:
 * - RTL rendering;
 * - an on-screen keyboard (22 letters + 5 final forms, Israeli layout);
 * - optional mapping of physical keys (by position, any OS layout) to Hebrew letters.
 */
export const HebrewInput = forwardRef<HebrewInputHandle, Props>(function HebrewInput(
  {
    value,
    onChange,
    onEnter,
    disabled,
    showKeyboard,
    mapPhysical,
    placeholder,
    ariaLabel,
    autoFocus,
    className,
    tone = 'neutral',
  },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [kbOpen, setKbOpen] = useState(showKeyboard);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);

  const insert = (text: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + text.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const backspace = () => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    if (start === end && start === 0) return;
    const from = start === end ? start - 1 : start;
    onChange(value.slice(0, from) + value.slice(end));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(from, from);
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter?.();
      return;
    }
    if (!mapPhysical || e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing) return;
    const mapped = PHYSICAL_KEY_TO_HEBREW[e.code];
    if (mapped && !/[֐-׿]/.test(e.key)) {
      e.preventDefault();
      insert(mapped);
    }
  };

  return (
    <div className={className}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          lang="he"
          dir="rtl"
          inputMode="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label={ariaLabel}
          placeholder={placeholder}
          autoFocus={autoFocus}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          className={cn(
            'input hebrew pe-12 text-2xl',
            tone === 'correct' && 'border-brand-500 bg-brand-50 dark:bg-brand-950/40',
            tone === 'wrong' && 'border-red-400 bg-red-50 dark:bg-red-950/40',
          )}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setKbOpen((o) => !o)}
          className="absolute end-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-ink-500 hover:bg-ink-100 dark:hover:bg-ink-800"
          aria-label={
            kbOpen
              ? tr('Скрыть клавиатуру иврита', 'Hide Hebrew keyboard')
              : tr('Показать клавиатуру иврита', 'Show Hebrew keyboard')
          }
          aria-pressed={kbOpen}
        >
          <Keyboard size={20} />
        </button>
      </div>
      {mapPhysical && (
        <p className="muted mt-1.5 text-xs">
          {tr(
            'Можно печатать с обычной клавиатуры: клавиши автоматически превращаются в буквы иврита по израильской раскладке.',
            'You can type on your regular keyboard: keys are converted to Hebrew letters using the Israeli layout.',
          )}
        </p>
      )}
      {kbOpen && (
        <div
          className="mt-3 select-none space-y-1.5 rounded-2xl bg-ink-100 p-2 dark:bg-ink-850"
          dir="rtl"
          role="group"
          aria-label={tr('Клавиатура иврита', 'Hebrew keyboard')}
        >
          {HEBREW_KEYBOARD_ROWS.map((row, i) => (
            <div key={i} className="flex justify-center gap-1">
              {row.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  lang="he"
                  disabled={disabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insert(ch)}
                  className="hebrew h-11 min-w-0 flex-1 rounded-xl bg-white text-xl font-medium shadow-sm transition hover:bg-brand-50 active:scale-95 dark:bg-ink-900 dark:hover:bg-ink-800 sm:max-w-12"
                  aria-label={tr(`Буква ${ch}`, `Letter ${ch}`)}
                >
                  {ch}
                </button>
              ))}
            </div>
          ))}
          <div className="flex justify-center gap-1" dir="ltr">
            <button
              type="button"
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={backspace}
              className="flex h-11 flex-1 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-ink-900 sm:max-w-24"
              aria-label={tr('Стереть', 'Backspace')}
            >
              <Delete size={18} />
            </button>
            <button
              type="button"
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(' ')}
              className="flex h-11 flex-[3] items-center justify-center rounded-xl bg-white shadow-sm dark:bg-ink-900 sm:max-w-64"
              aria-label={tr('Пробел', 'Space')}
            >
              <Space size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
