import { useEffect, useSyncExternalStore } from 'react';
import { data, type NewSound, type Sound } from '../data';

// Small shared store so every screen sees new sounds and play counts at once.
let sounds: Sound[] = [];
type Status = 'idle' | 'loading' | 'ready' | 'error';
let status = 'idle' as Status;
let snapshot: { sounds: Sound[]; status: Status } = { sounds, status };
const listeners = new Set<() => void>();

function emit() {
  snapshot = { sounds, status };
  listeners.forEach((l) => l());
}

async function refresh() {
  if (status === 'idle') {
    status = 'loading';
    emit();
  }
  try {
    sounds = await data.listSounds();
    status = 'ready';
  } catch {
    status = 'error';
  }
  emit();
}

export function useSounds() {
  const snap = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => snapshot,
  );
  useEffect(() => {
    if (status === 'idle') void refresh();
  }, []);

  return {
    sounds: snap.sounds,
    loading: snap.status === 'loading' || snap.status === 'idle',
    error: snap.status === 'error',
    byId: (id: string | null | undefined) => snap.sounds.find((s) => s.id === id),
    async create(input: NewSound, audio: Blob) {
      const s = await data.createSound(input, audio);
      await refresh();
      return s;
    },
    async countPlay(id: string) {
      sounds = sounds.map((s) => (s.id === id ? { ...s, plays: s.plays + 1 } : s));
      emit();
      await data.incrementPlays(id);
    },
    refresh,
  };
}
