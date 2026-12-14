import type { LeaderboardRow, NewSound, Score, ScorePeriod, Sound, User } from './types';

/**
 * Everything the UI needs from a backend. The app ships with a localStorage +
 * IndexedDB implementation (`localService.ts`); a Supabase implementation can be
 * dropped in behind the same interface (see README).
 */
export interface DataService {
  currentUser(): Promise<User>;
  listSounds(): Promise<Sound[]>;
  createSound(input: NewSound, audio: Blob): Promise<Sound>;
  incrementPlays(id: string): Promise<void>;
  /** Turn a stored audioUrl into something an <audio> element can play. */
  resolveAudio(audioUrl: string): Promise<string>;
  randomQuizRounds(count: number): Promise<{ soundId: string }[]>;
  addScore(points: number): Promise<Score>;
  leaderboard(period: ScorePeriod): Promise<LeaderboardRow[]>;
}
