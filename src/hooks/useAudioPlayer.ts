import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { player } from '../audio/player';

export interface PlayableClip {
  /** Unique key; for stored sounds use the sound id. */
  key: string;
  audioUrl: string;
  durationSec?: number;
}

/**
 * Control the app-wide audio element for one clip. Starting this clip stops
 * whatever else was playing. Values reflect this clip only.
 */
export function useAudioPlayer(clip: PlayableClip | null | undefined, opts: { onFirstPlay?: () => void; onEnded?: () => void } = {}) {
  const s = useSyncExternalStore(player.subscribe, player.getState);
  const isCurrent = !!clip && s.key === clip.key;
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const playedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!clip) return;
    return player.onEnded((k) => {
      if (k === clip.key) optsRef.current.onEnded?.();
    });
  }, [clip?.key]);

  const play = useCallback(() => {
    if (!clip) return;
    if (playedRef.current !== clip.key) {
      playedRef.current = clip.key;
      optsRef.current.onFirstPlay?.();
    }
    void player.play(clip.key, clip.audioUrl, clip.durationSec);
  }, [clip?.key, clip?.audioUrl, clip?.durationSec]);

  const pause = useCallback(() => player.pause(), []);
  const toggle = useCallback(() => {
    if (isCurrent && s.playing) player.pause();
    else play();
  }, [isCurrent, s.playing, play]);
  const seek = useCallback((t: number) => clip && player.seek(clip.key, t), [clip?.key]);
  const stop = useCallback(() => clip && player.stop(clip.key), [clip?.key]);

  const duration = (isCurrent && s.duration) || clip?.durationSec || 0;
  const currentTime = isCurrent ? s.currentTime : 0;
  return {
    isCurrent,
    playing: isCurrent && s.playing,
    loading: isCurrent && s.loading,
    error: isCurrent ? s.error : null,
    currentTime,
    duration,
    progress: duration ? Math.min(1, currentTime / duration) : 0,
    play,
    pause,
    toggle,
    seek,
    stop,
  };
}

export const stopAllAudio = () => player.stop();
