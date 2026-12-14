import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { fmtTime } from '../lib/format';
import s from './ui.module.css';

interface Props {
  peaks: number[];
  /** 0–1, played portion shown in lime. */
  progress?: number;
  height?: number;
  gap?: number;
  duration?: number;
  onSeek?: (fraction: number) => void;
  label?: string;
  /** Draw a vertical playhead at the right edge (live recording). */
  playheadEnd?: boolean;
  allLit?: boolean;
}

export function Waveform({ peaks, progress = 0, height = 64, gap = 3, duration = 0, onSeek, label = 'Seek', playheadEnd, allLit }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const seekFromEvent = (e: PointerEvent) => {
    if (!onSeek || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    onSeek(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
  };
  const onKey = (e: KeyboardEvent) => {
    if (!onSeek) return;
    const stepF = duration ? 5 / duration : 0.05;
    if (e.key === 'ArrowRight') onSeek(Math.min(1, progress + stepF));
    else if (e.key === 'ArrowLeft') onSeek(Math.max(0, progress - stepF));
    else if (e.key === 'Home') onSeek(0);
    else return;
    e.preventDefault();
  };
  const lit = Math.round(progress * peaks.length);
  return (
    <div
      ref={ref}
      className={`${s.wave} ${onSeek ? '' : s.static}`}
      style={{ height, gap }}
      onPointerDown={onSeek ? seekFromEvent : undefined}
      role={onSeek ? 'slider' : 'img'}
      tabIndex={onSeek ? 0 : undefined}
      aria-label={onSeek ? label : 'Waveform'}
      aria-valuemin={onSeek ? 0 : undefined}
      aria-valuemax={onSeek ? Math.round(duration) : undefined}
      aria-valuenow={onSeek ? Math.round(progress * duration) : undefined}
      aria-valuetext={onSeek ? `${fmtTime(progress * duration)} of ${fmtTime(duration)}` : undefined}
      onKeyDown={onKey}
    >
      {peaks.map((p, i) => (
        <span key={i} className={`${s.bar} ${allLit || i < lit ? s.on : ''}`} style={{ height: `${Math.round(p * 100)}%` }} />
      ))}
      {playheadEnd && (
        <span aria-hidden="true" style={{ position: 'absolute', right: -6, top: -10, bottom: -10, width: 2, background: '#F2F4EF', borderRadius: 2 }} />
      )}
    </div>
  );
}
