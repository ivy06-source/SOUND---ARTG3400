import { useCallback, useEffect, useRef, useState } from 'react';

export type RecorderStatus =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'paused'
  | 'stopped'
  | 'denied'
  | 'unsupported'
  | 'error';

export const MAX_RECORDING_SEC = 180;
const LEVEL_INTERVAL_MS = 70;

/** RMS (0–1) → a rough SPL-style dB estimate. Phone mics aren't calibrated. */
const rmsToDb = (rms: number) => Math.max(30, Math.min(100, 20 * Math.log10(Math.max(rms, 1e-5)) + 100));

function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
}

export function useRecorder(maxSec = MAX_RECORDING_SEC) {
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [db, setDb] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; durationSec: number; avgDb: number; peaks: number[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const r = useRef({
    stream: null as MediaStream | null,
    ctx: null as AudioContext | null,
    analyser: null as AnalyserNode | null,
    rec: null as MediaRecorder | null,
    chunks: [] as Blob[],
    raf: 0,
    startedAt: 0,
    accumulated: 0,
    lastLevelAt: 0,
    all: [] as number[],
    dbSum: 0,
    dbCount: 0,
    url: null as string | null,
  });

  const elapsedNow = () => {
    const s = r.current;
    return s.accumulated + (s.startedAt ? (performance.now() - s.startedAt) / 1000 : 0);
  };

  const teardown = useCallback(() => {
    const s = r.current;
    cancelAnimationFrame(s.raf);
    s.stream?.getTracks().forEach((t) => t.stop());
    void s.ctx?.close().catch(() => {});
    s.stream = null;
    s.ctx = null;
    s.analyser = null;
  }, []);

  const stop = useCallback(() => {
    const s = r.current;
    if (!s.rec || s.rec.state === 'inactive') return;
    s.accumulated = elapsedNow();
    s.startedAt = 0;
    s.rec.stop();
  }, []);

  const loop = useCallback(() => {
    const s = r.current;
    if (!s.analyser) return;
    const buf = new Float32Array(s.analyser.fftSize);
    const step = () => {
      if (!s.analyser) return;
      const now = performance.now();
      if (s.rec?.state === 'recording' && now - s.lastLevelAt >= LEVEL_INTERVAL_MS) {
        s.lastLevelAt = now;
        s.analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        const d = rmsToDb(rms);
        s.dbSum += d;
        s.dbCount++;
        const level = Math.min(1, Math.max(0.08, rms * 6));
        s.all.push(level);
        setLevels((prev) => [...prev.slice(-79), level]);
        setDb(Math.round(d));
        const e = elapsedNow();
        setElapsed(e);
        if (e >= maxSec) {
          stop();
          return;
        }
      }
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }, [maxSec, stop]);

  const reset = useCallback(() => {
    const s = r.current;
    if (s.rec && s.rec.state !== 'inactive') {
      s.rec.onstop = null;
      s.rec.stop();
    }
    teardown();
    if (s.url) URL.revokeObjectURL(s.url);
    Object.assign(s, { rec: null, chunks: [], startedAt: 0, accumulated: 0, all: [], dbSum: 0, dbCount: 0, url: null });
    setStatus('idle');
    setElapsed(0);
    setLevels([]);
    setDb(null);
    setResult(null);
    setError(null);
  }, [teardown]);

  const start = useCallback(async () => {
    reset();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('unsupported');
      setError('Recording is not supported in this browser. Try uploading a file instead.');
      return;
    }
    setStatus('requesting');
    const s = r.current;
    try {
      s.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      const name = (e as DOMException).name;
      const denied = name === 'NotAllowedError' || name === 'SecurityError';
      setStatus(denied ? 'denied' : 'error');
      setError(
        denied
          ? 'Microphone access was blocked. Allow it in your browser’s site settings, or upload a file instead.'
          : name === 'NotFoundError'
            ? 'No microphone was found on this device.'
            : 'The microphone could not be started.',
      );
      return;
    }
    s.ctx = new AudioContext();
    const src = s.ctx.createMediaStreamSource(s.stream);
    s.analyser = s.ctx.createAnalyser();
    s.analyser.fftSize = 2048;
    src.connect(s.analyser);

    const mimeType = pickMime();
    const rec = new MediaRecorder(s.stream, mimeType ? { mimeType } : undefined);
    s.rec = rec;
    s.chunks = [];
    rec.ondataavailable = (e) => e.data.size && s.chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(s.chunks, { type: rec.mimeType || mimeType || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      s.url = url;
      const durationSec = Math.min(maxSec, elapsedNow());
      const n = 64;
      const all = s.all.length ? s.all : [0.1];
      const peaks = Array.from({ length: n }, (_, i) => {
        const a = Math.floor((i * all.length) / n);
        const b = Math.max(a + 1, Math.floor(((i + 1) * all.length) / n));
        return Math.max(...all.slice(a, b));
      });
      const max = Math.max(...peaks, 1e-6);
      setResult({
        blob,
        url,
        durationSec,
        avgDb: s.dbCount ? Math.round(s.dbSum / s.dbCount) : 55,
        peaks: peaks.map((p) => 0.12 + 0.88 * (p / max)),
      });
      setElapsed(durationSec);
      setStatus('stopped');
      teardown();
    };
    rec.start(250);
    s.startedAt = performance.now();
    s.lastLevelAt = 0;
    setStatus('recording');
    loop();
  }, [loop, maxSec, reset, teardown]);

  const pause = useCallback(() => {
    const s = r.current;
    if (s.rec?.state !== 'recording') return;
    s.rec.pause();
    s.accumulated = elapsedNow();
    s.startedAt = 0;
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    const s = r.current;
    if (s.rec?.state !== 'paused') return;
    s.rec.resume();
    s.startedAt = performance.now();
    setStatus('recording');
  }, []);

  useEffect(() => () => reset(), [reset]);

  return { status, elapsed, levels, db, result, error, start, pause, resume, stop, reset, maxSec };
}
