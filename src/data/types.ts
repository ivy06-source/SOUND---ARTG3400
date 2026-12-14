export type SoundLevel = 'quiet' | 'normal' | 'loud';

export interface Sound {
  id: string;
  title: string;
  placeName: string;
  lat: number;
  lng: number;
  category?: string;
  db: number;
  soundLevel: SoundLevel;
  durationSec: number;
  /** http(s) URL, `idb:<key>` (locally stored upload) or `synth:<kind>:<seed>:<sec>` (generated sample). */
  audioUrl: string;
  note?: string;
  /** One-line clue used by the quiz. */
  hint?: string;
  recordedAt: string;
  plays: number;
  userId: string;
}

export type NewSound = Omit<Sound, 'id' | 'audioUrl' | 'plays' | 'userId' | 'recordedAt'> & {
  recordedAt?: string;
};

export interface QuizRound {
  soundId: string;
}

export type ScorePeriod = 'week' | 'month' | 'all';

export interface Score {
  userId: string;
  username: string;
  points: number;
  /** The period the game was recorded in. Leaderboards filter by `createdAt`. */
  period: ScorePeriod;
  createdAt: string;
}

export interface User {
  id: string;
  username: string;
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  points: number;
}
