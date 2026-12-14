import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import s from './ui.module.css';

export function BrandBar() {
  return (
    <header className={`panel ${s.topLeft}`}>
      <Link to="/" style={{ textDecoration: 'none' }}>
        <h1 className={s.brand}>Discover Northeastern Sound</h1>
      </Link>
      <span className={s.brandDivider} aria-hidden="true" />
      <span className={s.brandSub}>Boston campus</span>
    </header>
  );
}

export function BackBar({ title, onBack, backLabel = 'Back to explore' }: { title: string; onBack: () => void; backLabel?: string }) {
  return (
    <header className={`panel ${s.topLeft} ${s.withBack}`}>
      <button type="button" className="icon-btn" onClick={onBack} aria-label={backLabel}>
        <ChevronLeft size={20} strokeWidth={1.75} />
      </button>
      <h1 className={s.pageTitle}>{title}</h1>
    </header>
  );
}

export function TopRight({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <nav className={`panel ${s.topRight}`} aria-label={label}>
      {children}
    </nav>
  );
}

export function StatusPill({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className={`panel ${s.topRight} ${s.statusPill}`} role="status" aria-live="polite">
      {icon}
      <span>{children}</span>
    </div>
  );
}
