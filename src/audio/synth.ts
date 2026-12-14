/**
 * Procedural "field recordings" for the seed data, so the demo has audio
 * without shipping files. Each kind layers filtered noise, chirps, tones and
 * bursts; output is deterministic for a given seed.
 */
export const SAMPLE_RATE = 22050;

function rng(seed: number) {
  let a = seed * 2654435761 + 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const coef = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / SAMPLE_RATE);

type Rand = () => number;

/** Smooth random envelope in [0,1] changing at `rate` Hz. */
function valueNoise(r: Rand, n: number, rate: number): Float32Array {
  const step = Math.max(1, Math.floor(SAMPLE_RATE / rate));
  const pts = Array.from({ length: Math.ceil(n / step) + 2 }, r);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / step);
    const f = (i % step) / step;
    const s = (1 - Math.cos(f * Math.PI)) / 2;
    out[i] = pts[k] * (1 - s) + pts[k + 1] * s;
  }
  return out;
}

interface BedOpts {
  lp: number;
  hp?: number;
  gain: number;
  modRate?: number;
  modDepth?: number;
}

function noiseBed(out: Float32Array, r: Rand, o: BedOpts) {
  const a = coef(o.lp);
  const b = o.hp ? coef(o.hp) : 0;
  const env = o.modRate ? valueNoise(r, out.length, o.modRate) : null;
  const depth = o.modDepth ?? 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < out.length; i++) {
    const x = r() * 2 - 1;
    y1 += a * (x - y1);
    y2 += b * (y1 - y2);
    const v = o.hp ? y1 - y2 : y1;
    const m = env ? 1 - depth + depth * env[i] : 1;
    out[i] += v * o.gain * m;
  }
}

function brown(out: Float32Array, r: Rand, gain: number) {
  let y = 0;
  for (let i = 0; i < out.length; i++) {
    y = (y + 0.02 * (r() * 2 - 1)) * 0.998;
    out[i] += y * gain;
  }
}

function chirp(out: Float32Array, t0: number, dur: number, f0: number, f1: number, gain: number) {
  const s0 = Math.floor(t0 * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  let ph = 0;
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / len;
    const f = f0 + (f1 - f0) * t;
    ph += (2 * Math.PI * f) / SAMPLE_RATE;
    out[s0 + i] += Math.sin(ph) * Math.sin(Math.PI * t) ** 2 * gain;
  }
}

function tone(out: Float32Array, t0: number, dur: number, freq: number, gain: number, decay = 3, partials = [1]) {
  const s0 = Math.floor(t0 * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.01);
    let v = 0;
    partials.forEach((p, k) => (v += Math.sin(2 * Math.PI * freq * p * t) / (k + 1)));
    out[s0 + i] += v * gain * attack * Math.exp(-decay * t);
  }
}

function burst(out: Float32Array, r: Rand, t0: number, dur: number, lp: number, gain: number) {
  const s0 = Math.floor(t0 * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  const a = coef(lp);
  let y = 0;
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    y += a * (r() * 2 - 1 - y);
    out[s0 + i] += y * gain * Math.exp((-6 * i) / len);
  }
}

function swell(out: Float32Array, r: Rand, tc: number, width: number, lp: number, gain: number) {
  const a = coef(lp);
  const s0 = Math.max(0, Math.floor((tc - width * 2) * SAMPLE_RATE));
  const s1 = Math.min(out.length, Math.floor((tc + width * 2) * SAMPLE_RATE));
  let y = 0;
  for (let i = s0; i < s1; i++) {
    const t = i / SAMPLE_RATE - tc;
    y += a * (r() * 2 - 1 - y);
    out[i] += y * gain * Math.exp(-(t * t) / (2 * width * width));
  }
}

function pluck(out: Float32Array, r: Rand, t0: number, freq: number, gain: number, dur = 1.6) {
  const s0 = Math.floor(t0 * SAMPLE_RATE);
  const p = Math.max(2, Math.round(SAMPLE_RATE / freq));
  const buf = Float32Array.from({ length: p }, () => r() * 2 - 1);
  const len = Math.floor(dur * SAMPLE_RATE);
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const k = i % p;
    const v = buf[k];
    buf[k] = 0.996 * 0.5 * (buf[k] + buf[(k + 1) % p]);
    out[s0 + i] += v * gain;
  }
}

function babble(out: Float32Array, r: Rand, voices: number, gain: number) {
  for (let v = 0; v < voices; v++) {
    noiseBed(out, r, { lp: 900 + r() * 1400, hp: 180 + r() * 200, gain: gain / Math.sqrt(voices), modRate: 4 + r() * 4, modDepth: 0.95 });
  }
}

function every(r: Rand, dur: number, min: number, max: number, fn: (t: number) => void) {
  for (let t = r() * min; t < dur; t += min + r() * (max - min)) fn(t);
}

const SCALE = [196, 220, 246.9, 293.7, 329.6, 392, 440, 493.9];

export function synthesize(kind: string, seed: number, dur: number): Float32Array {
  const r = rng(seed);
  const out = new Float32Array(Math.floor(dur * SAMPLE_RATE));

  switch (kind) {
    case 'birds':
    case 'pond': {
      noiseBed(out, r, { lp: 700, gain: kind === 'pond' ? 0.35 : 0.25, modRate: 0.3, modDepth: 0.4 });
      if (kind === 'pond') noiseBed(out, r, { lp: 5000, hp: 1500, gain: 0.25, modRate: 2, modDepth: 0.6 });
      every(r, dur, 0.4, 2.2, (t) => {
        const n = 1 + Math.floor(r() * 4);
        const f = 2600 + r() * 2600;
        for (let k = 0; k < n; k++) chirp(out, t + k * 0.13, 0.06 + r() * 0.08, f, f + (r() - 0.3) * 1800, 0.35);
      });
      if (kind === 'pond')
        every(r, dur, 4, 9, (t) => {
          for (let k = 0; k < 2 + r() * 3; k++) tone(out, t + k * 0.35, 0.28, 310 + r() * 40, 0.25, 6, [1, 2, 3, 4]);
        });
      break;
    }
    case 'crowd': {
      babble(out, r, 10, 1.0);
      noiseBed(out, r, { lp: 300, gain: 0.3 });
      every(r, dur, 0.6, 2.5, (t) => burst(out, r, t, 0.05, 6000, 0.35)); // trays, cutlery
      every(r, dur, 3, 8, (t) => tone(out, t, 0.6, 1800 + r() * 900, 0.08, 7, [1, 2.7]));
      break;
    }
    case 'music': {
      babble(out, r, 4, 0.35);
      const bpm = 84 + r() * 30;
      const beat = 60 / bpm;
      let root = Math.floor(r() * 3);
      for (let t = 0.3, b = 0; t < dur - 1; t += beat / 2, b++) {
        if (b % 8 === 0) root = Math.floor(r() * 4);
        const note = SCALE[(root + [0, 2, 4, 2, 5, 4, 2, 4][b % 8]) % SCALE.length];
        pluck(out, r, t, note, 0.45);
        if (b % 4 === 0) pluck(out, r, t, note / 2, 0.35, 2.4);
      }
      break;
    }
    case 'park': {
      noiseBed(out, r, { lp: 600, gain: 0.3, modRate: 0.4, modDepth: 0.5 });
      babble(out, r, 3, 0.5);
      every(r, dur, 1, 4, (t) => chirp(out, t, 0.1, 3200 + r() * 1500, 2800, 0.15));
      every(r, dur, 2, 6, (t) => burst(out, r, t, 0.04, 2000, 0.5)); // footfalls, a catch
      break;
    }
    case 'water': {
      noiseBed(out, r, { lp: 6000, hp: 900, gain: 0.7, modRate: 6, modDepth: 0.25 });
      noiseBed(out, r, { lp: 400, gain: 0.25 });
      every(r, dur, 0.05, 0.3, (t) => chirp(out, t, 0.02, 900 + r() * 1200, 1800 + r() * 900, 0.06));
      break;
    }
    case 'hum': {
      tone(out, 0, dur, 120, 0.12, 0, [1, 2, 3]);
      noiseBed(out, r, { lp: 450, gain: 0.45, modRate: 0.2, modDepth: 0.2 });
      every(r, dur, 4, 10, (t) => {
        for (let k = 0; k < 6 + r() * 6; k++) burst(out, r, t + k * 0.52, 0.06, 1500, 0.45);
      });
      every(r, dur, 8, 15, (t) => babble(out.subarray(Math.floor(t * SAMPLE_RATE), Math.floor((t + 2.5) * SAMPLE_RATE)), r, 2, 0.25));
      break;
    }
    case 'bridge': {
      noiseBed(out, r, { lp: 500, gain: 0.8, modRate: 0.35, modDepth: 0.85 });
      noiseBed(out, r, { lp: 2500, hp: 800, gain: 0.25, modRate: 0.5, modDepth: 0.9 });
      const tc = dur * (0.4 + r() * 0.2);
      swell(out, r, tc, dur * 0.12, 260, 1.6);
      for (let k = 0; k < 14; k++) burst(out, r, tc - 3 + k * 0.42, 0.08, 700, 0.6); // wheels on joints
      break;
    }
    case 'arena': {
      babble(out, r, 14, 1.0);
      noiseBed(out, r, { lp: 250, gain: 0.5 });
      every(r, dur, 0.5, 2.2, (t) => burst(out, r, t, 0.09, 3500, 1.3)); // pucks off boards
      every(r, dur, 1.5, 4, (t) => swell(out, r, t, 0.3, 6000, 0.12)); // skates
      every(r, dur, 10, 18, (t) => swell(out, r, t, 1.0, 1400, 0.7)); // crowd swells
      break;
    }
    case 'train': {
      brown(out, r, 2.2);
      noiseBed(out, r, { lp: 300, gain: 0.4 });
      const arrive = dur * 0.25;
      swell(out, r, arrive, dur * 0.18, 350, 2.2);
      for (let t = arrive - 2; t < arrive + 4; t += 0.05) chirp(out, t, 0.06, 3150 + 120 * Math.sin(t * 9), 3250, 0.05);
      tone(out, arrive + 5, 1.8, 880, 0.18, 2, [1, 2.76, 5.4]);
      tone(out, arrive + 5.5, 1.8, 660, 0.18, 2, [1, 2.76, 5.4]);
      babble(out, r, 4, 0.35);
      every(r, dur, 6, 12, (t) => tone(out, t, 1.6, 440, 0.06, 1.2, [1, 2, 3]));
      break;
    }
    case 'traffic':
    default: {
      brown(out, r, 1.8);
      noiseBed(out, r, { lp: 350, gain: 0.45 });
      every(r, dur, 2, 6, (t) => swell(out, r, t, 0.9 + r(), 500 + r() * 600, 1.4));
      every(r, dur, 12, 25, (t) => {
        tone(out, t, 0.5, 415, 0.2, 0.5, [1, 2, 3]);
        tone(out, t, 0.5, 523, 0.15, 0.5, [1, 2]);
      });
      break;
    }
  }

  // Normalise, with a short fade in/out.
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const g = peak > 0 ? 0.85 / peak : 0;
  const fade = SAMPLE_RATE * 0.4;
  for (let i = 0; i < out.length; i++) {
    const f = Math.min(1, i / fade, (out.length - i) / fade);
    out[i] *= g * f;
  }
  return out;
}

export function encodeWav(samples: Float32Array, sampleRate = SAMPLE_RATE): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
