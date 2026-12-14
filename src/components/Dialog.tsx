import { useEffect, useRef, type ReactNode } from 'react';
import { useEscape } from '../hooks/useEscape';
import s from './ui.module.css';

interface Props {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  /** Show the soft shade behind the dialog. */
  shade?: boolean;
  width?: number;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Modal dialog with focus management, a focus trap and Esc to close. */
export function Dialog({ labelledBy, onClose, children, className = '', shade = true, width }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEscape(onClose);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    return () => prev?.focus?.();
  }, []);

  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      last.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === last) {
      first.focus();
      e.preventDefault();
    }
  };

  const box = (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      className={`panel ${s.dialog} ${className}`}
      style={width ? { width: `min(${width}px, 100%)` } : undefined}
      onKeyDown={trap}
    >
      {children}
    </div>
  );
  return shade ? <div className="shade">{box}</div> : box;
}
