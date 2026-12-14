import { resolveAudioUrl } from './resolve';

export interface PlayerState {
  /** Key of the clip loaded into the shared element (usually a sound id). */
  key: string | null;
  playing: boolean;
  loading: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
}

/**
 * One <audio> element for the whole app, so only one sound ever plays at a time.
 * Components talk to it through useAudioPlayer().
 */
class AudioController {
  private el = new Audio();
  private raf = 0;
  private loadToken = 0;
  state: PlayerState = { key: null, playing: false, loading: false, currentTime: 0, duration: 0, error: null };
  private listeners = new Set<() => void>();
  private endedListeners = new Set<(key: string) => void>();

  constructor() {
    this.el.preload = 'auto';
    this.el.addEventListener('play', () => this.set({ playing: true }));
    this.el.addEventListener('pause', () => this.set({ playing: false }));
    this.el.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(this.el.duration)) this.set({ duration: this.el.duration });
    });
    this.el.addEventListener('durationchange', () => {
      if (Number.isFinite(this.el.duration)) this.set({ duration: this.el.duration });
    });
    this.el.addEventListener('ended', () => {
      this.set({ playing: false, currentTime: this.state.duration });
      const k = this.state.key;
      if (k) this.endedListeners.forEach((l) => l(k));
    });
    this.el.addEventListener('error', () => {
      if (this.el.src) this.set({ playing: false, loading: false, error: 'This sound could not be played.' });
    });
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getState = () => this.state;
  onEnded(l: (key: string) => void): () => void {
    this.endedListeners.add(l);
    return () => {
      this.endedListeners.delete(l);
    };
  }

  private set(p: Partial<PlayerState>) {
    this.state = { ...this.state, ...p };
    this.listeners.forEach((l) => l());
  }

  private tick = () => {
    if (!this.el.paused) {
      this.set({ currentTime: this.el.currentTime });
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  async play(key: string, audioUrl: string, durationHint = 0) {
    if (this.state.key !== key) {
      const token = ++this.loadToken;
      this.el.pause();
      this.set({ key, loading: true, playing: false, currentTime: 0, duration: durationHint, error: null });
      try {
        const src = await resolveAudioUrl(audioUrl);
        if (token !== this.loadToken) return;
        this.el.src = src;
      } catch (e) {
        if (token === this.loadToken) this.set({ loading: false, error: (e as Error).message });
        return;
      }
    } else if (this.el.ended) {
      this.el.currentTime = 0;
    }
    try {
      await this.el.play();
      this.set({ loading: false, error: null });
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(this.tick);
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') this.set({ loading: false, error: 'Playback was blocked. Try again.' });
    }
  }

  pause() {
    this.el.pause();
  }

  seek(key: string, t: number) {
    if (this.state.key !== key) return;
    this.el.currentTime = Math.max(0, Math.min(t, this.state.duration || t));
    this.set({ currentTime: this.el.currentTime });
  }

  /** Stop and unload. Pass a key to only stop if that clip is the current one. */
  stop(key?: string) {
    if (key && this.state.key !== key) return;
    this.loadToken++;
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
    this.set({ key: null, playing: false, loading: false, currentTime: 0, duration: 0, error: null });
  }
}

export const player = new AudioController();
