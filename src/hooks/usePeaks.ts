import { useEffect, useState } from 'react';
import { loadPeaks, placeholderPeaks } from '../audio/peaks';

export function usePeaks(audioUrl: string | null | undefined, bars: number): number[] {
  const [peaks, setPeaks] = useState(() => placeholderPeaks(audioUrl ?? '', bars));
  useEffect(() => {
    if (!audioUrl) return;
    let live = true;
    setPeaks(placeholderPeaks(audioUrl, bars));
    // Let the UI paint before doing the heavier synthesis/decoding work.
    const t = setTimeout(() => {
      loadPeaks(audioUrl, bars)
        .then((p) => live && setPeaks(p))
        .catch(() => {});
    }, 30);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [audioUrl, bars]);
  return peaks;
}
