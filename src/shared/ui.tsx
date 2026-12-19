import { useId, useState, useEffect, useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { X, AlertCircle, LoaderCircle, ArrowLeft, RefreshCw, Moon, Sun, type LucideIcon } from 'lucide-react';
import { ApiError } from './client';
import { decimalText, digits, latin } from './locale';

// The display and canonical value differ by one-for-one character substitutions.
// Keep the caret in place when editing in the middle with a Latin keyboard.
type DigitProps = Omit<ComponentPropsWithRef<'input'>, 'value' | 'onChange' | 'type'> & {
  value: string;
  type?: 'text' | 'tel' | 'search';
  onValue: (value: string) => void;
};
export function DigitInput({ value, onValue, ...props }: DigitProps) {
  const caret = useRef<{ input: HTMLInputElement; start: number; end: number } | null>(null);
  const format = props.inputMode === 'decimal' ? decimalText : digits;
  useLayoutEffect(() => {
    const saved = caret.current;
    caret.current = null;
    if (saved && saved.input === document.activeElement) saved.input.setSelectionRange(saved.start, saved.end);
  });
  return <input {...props} value={format(value)} onChange={(event) => {
    const input = event.currentTarget;
    const { selectionStart: start, selectionEnd: end } = input;
    const next = latin(input.value);
    if (start !== null && end !== null && format(next) !== input.value && next !== value) {
      caret.current = { input, start, end };
    }
    onValue(next);
  }} />;
}

export function Logo() {
  return (
    <span className="wordmark">
      <svg width="40" height="40" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#145beb" />
        <path d="M34 15a13 13 0 1 0 0 18" fill="none" stroke="white" strokeWidth="6" strokeLinecap="round" />
        <circle cx="27" cy="24" r="4" fill="#9ce4ff" />
      </svg>
      کلاینترا
    </span>
  );
}
export function ThemeButton() {
  function toggle() {
    const root = document.documentElement;
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = theme;
    try { localStorage.setItem('clientra:theme', theme); } catch { /* Private window */ }
  }
  return (
    <button type="button" className="btn theme-btn" onClick={toggle} title="تغییر حالت روشن و تیره">
      <span className="to-dark"><Moon size={19} /> <span>حالت تیره</span></span>
      <span className="to-light"><Sun size={19} /> <span>حالت روشن</span></span>
    </button>
  );
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={21} /> در حال دریافت…
    </div>
  );
}
export function useWait(error: unknown) {
  const deadline = error instanceof ApiError ? error.retryAt : 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= deadline) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
  }, [deadline]);
  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
}
export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  const wait = useWait(error);
  if (!error) return null;
  return (
    <div className="problem" role="alert">
      <AlertCircle size={17} />
      <span>
        {error instanceof Error ? digits(error.message) : 'اطلاعات دریافت نشد.'}
        {wait > 0 && ` · ${digits(wait)} ثانیه`}
      </span>
      {retry && (
        <button type="button" className="btn" aria-label="تلاش مجدد" onClick={retry} disabled={!!wait}>
          <RefreshCw size={16} /> تلاش دوباره
        </button>
      )}
    </div>
  );
}
export function Panel({
  title,
  eyebrow,
  onClose,
  children,
  small = false,
  locked = false,
  icon: Icon,
  danger = false,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  small?: boolean;
  locked?: boolean;
  icon?: LucideIcon;
  danger?: boolean;
}) {
  const heading = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={small ? 'modal compact' : 'modal'}
      aria-labelledby={heading}
      aria-describedby={eyebrow ? `${heading}-context` : undefined}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (!locked) onClose();
      }}
      onPointerCancel={() => { pressedOutside.current = false; }}
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedOutside.current && e.target === e.currentTarget && !locked) onClose();
        pressedOutside.current = false;
      }}
    >
      <div className="panel-body">
        <header className="row">
          {Icon && <span className={danger ? 'panel-icon danger' : 'panel-icon'}><Icon size={22} aria-hidden /></span>}
          <div>
            <h2 id={heading}>{title}</h2>
            {eyebrow && <small id={`${heading}-context`} title={eyebrow}>{eyebrow}</small>}
          </div>
          <button type="button" className="icon soft" aria-label="بستن" onClick={onClose} disabled={locked}>
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function More() {
  return <ArrowLeft size={17} aria-hidden />;
}
