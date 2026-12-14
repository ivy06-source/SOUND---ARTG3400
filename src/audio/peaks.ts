import { getSamples } from './resolve';

/** Normalised (0.12–1) bar heights from raw samples. */
export function computePeaks(samples: Float32Array, bars: number): number[] {
  const size = Math.max(1, Math.floor(samples.length / bars));
  const raw: number[] = [];
  for (let b = 0; b < bars; b++) {
    let sum = 0;
    const start = b * size;
    for (let i = start; i < start + size && i < samples.length; i++) sum += samples[i] * samples[i];
    raw.push(Math.sqrt(sum / size));
  }
  const max = Math.max(...raw, 1e-6);
  return raw.map((v) => 0.12 + 0.88 * (v / max));
}

/** Deterministic placeholder bars, used until real peaks load. */
export function placeholderPeaks(key: string, bars: number): number[] {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Array.from({ length: bars }, (_, i) => {
    h = (h * 1103515245 + 12345) | 0;
    const n = ((h >>> 8) & 0xffff) / 0xffff;
    return 0.3 + 0.5 * n * (0.6 + 0.4 * Math.sin(i / 3));
  });
}

const cache = new Map<string, Promise<number[]>>();

export function loadPeaks(audioUrl: string, bars: number): Promise<number[]> {
  const key = `${bars}|${audioUrl}`;
  let p = cache.get(key);
  if (!p) {
    p = getSamples(audioUrl).then((s) => computePeaks(s, bars));
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}
