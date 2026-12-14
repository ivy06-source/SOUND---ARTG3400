import { memo } from 'react';
import type { Sound } from '../data';
import { dbT, loudnessColor } from '../lib/loudness';
import { HtmlMarker } from './HtmlMarker';
import styles from './Map.module.css';

export type MarkerVariant = 'full' | 'dot';

interface Props {
  sounds: Sound[];
  variant?: MarkerVariant;
  selectedId?: string | null;
  onSelect?: (s: Sound) => void;
  hiddenIds?: Set<string>;
  dimIds?: Set<string> | 'all';
  showGlow?: boolean;
}

const sizes = (db: number) => {
  const t = dbT(db);
  const outer = 54 + t * 56; // ring diameter in px at campus zoom
  return { outer, inner: outer * 0.56, glow: outer * 2.9 };
};

export const SoundMarkers = memo(function SoundMarkers({
  sounds,
  variant = 'full',
  selectedId,
  onSelect,
  hiddenIds,
  dimIds,
  showGlow = true,
}: Props) {
  const visible = sounds.filter((s) => !hiddenIds?.has(s.id));
  const isDim = (id: string) => dimIds === 'all' || !!dimIds?.has(id);
  return (
    <>
      {showGlow &&
        visible.map((s) => {
          const { glow } = sizes(s.db);
          return (
            <HtmlMarker key={`g-${s.id}`} lngLat={[s.lng, s.lat]} className={styles.glowMarker} zIndex={0}>
              <div
                className={`${styles.glow} ${isDim(s.id) ? styles.dim : ''}`}
                style={{ ['--c' as string]: loudnessColor(s.db), ['--size' as string]: `${glow}px` }}
              />
            </HtmlMarker>
          );
        })}
      {visible.map((s) => {
        const { outer, inner } = sizes(s.db);
        const selected = s.id === selectedId;
        const cls = [
          styles.soundMarker,
          selected && styles.selected,
          variant === 'dot' && styles.small,
          isDim(s.id) && styles.dim,
        ]
          .filter(Boolean)
          .join(' ');
        const vars = { ['--c' as string]: loudnessColor(s.db) };
        const body = (
          <>
            {variant === 'full' && (
              <>
                <span className={`${styles.ring} ${styles.outer}`} style={{ ['--r' as string]: `${outer}px` }} />
                <span className={styles.ring} style={{ ['--r' as string]: `${inner}px` }} />
              </>
            )}
            {selected && <span className={styles.pulse} />}
            <span className={styles.dot} />
          </>
        );
        return (
          <HtmlMarker key={s.id} lngLat={[s.lng, s.lat]} zIndex={selected ? 5 : 2}>
            {onSelect ? (
              <button
                type="button"
                className={cls}
                style={vars}
                aria-label={`${s.title}, ${s.placeName}, ${s.db} dB`}
                aria-pressed={selected}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(s);
                }}
              >
                {body}
              </button>
            ) : (
              <span className={cls} style={vars} aria-hidden="true">
                {body}
              </span>
            )}
          </HtmlMarker>
        );
      })}
    </>
  );
});
