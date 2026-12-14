import type { SoundLevel } from '../data/types';

export const LOUD = {
  teal: '#4FC3B0',
  yellow: '#E9C95B',
  orange: '#F2994A',
  coral: '#FF5E4D',
} as const;

export function loudnessColor(db: number): string {
  if (db < 50) return LOUD.teal;
  if (db < 65) return LOUD.yellow;
  if (db < 76) return LOUD.orange;
  return LOUD.coral;
}

export function levelForDb(db: number): SoundLevel {
  if (db < 50) return 'quiet';
  if (db < 65) return 'normal';
  return 'loud';
}

export const LEVEL_RANGE: Record<SoundLevel, [number, number]> = {
  quiet: [35, 49],
  normal: [50, 64],
  loud: [65, 85],
};

export const LEVEL_DEFAULT_DB: Record<SoundLevel, number> = { quiet: 44, normal: 58, loud: 72 };

/** Keep a measured dB estimate consistent with the level the user chose. */
export function dbForLevel(level: SoundLevel, measured?: number | null): number {
  const [lo, hi] = LEVEL_RANGE[level];
  if (measured == null || !Number.isFinite(measured)) return LEVEL_DEFAULT_DB[level];
  return Math.round(Math.min(hi, Math.max(lo, measured)));
}

/** 0 at 35 dB, 1 at 85 dB. */
export const dbT = (db: number) => Math.min(1, Math.max(0, (db - 35) / 50));
