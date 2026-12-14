import { encodeWav, synthesize } from './synth';
import { getBlob } from '../data/idb';

const urlCache = new Map<string, Promise<string>>();
const synthCache = new Map<string, Float32Array>();

function synthSamples(audioUrl: string): Float32Array {
  let s = synthCache.get(audioUrl);
  if (!s) {
    const [, kind, seed, dur] = audioUrl.split(':');
    s = synthesize(kind, Number(seed), Number(dur));
    synthCache.set(audioUrl, s);
  }
  return s;
}

/** Turn a stored audioUrl (`synth:`, `idb:` or http/blob URL) into a playable URL. */
export function resolveAudioUrl(audioUrl: string): Promise<string> {
  let p = urlCache.get(audioUrl);
  if (!p) {
    p = (async () => {
      if (audioUrl.startsWith('synth:')) return URL.createObjectURL(encodeWav(synthSamples(audioUrl)));
      if (audioUrl.startsWith('idb:')) {
        const blob = await getBlob(audioUrl.slice(4));
        if (!blob) throw new Error('This recording is no longer stored on this device.');
        return URL.createObjectURL(blob);
      }
      return audioUrl;
    })();
    p.catch(() => urlCache.delete(audioUrl));
    urlCache.set(audioUrl, p);
  }
  return p;
}

let ctx: AudioContext | null = null;
const decodeCtx = () => (ctx ??= new AudioContext());

export async function decodeBlob(blob: Blob): Promise<AudioBuffer> {
  return decodeCtx().decodeAudioData(await blob.arrayBuffer());
}

/** Mono samples for a stored sound, for waveform drawing. */
export async function getSamples(audioUrl: string): Promise<Float32Array> {
  if (audioUrl.startsWith('synth:')) return synthSamples(audioUrl);
  const url = await resolveAudioUrl(audioUrl);
  const blob = await (await fetch(url)).blob();
  return (await decodeBlob(blob)).getChannelData(0);
}
