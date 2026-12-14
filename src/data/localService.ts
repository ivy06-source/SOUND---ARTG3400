import type { DataService } from './service';
import type { LeaderboardRow, NewSound, Score, ScorePeriod, Sound, User } from './types';
import { ME, SEED_SOUNDS, seedScores } from './seed';
import { putBlob } from './idb';
import { resolveAudioUrl } from '../audio/resolve';

const K = { sounds: 'dns.sounds.v1', scores: 'dns.scores.v1', user: 'dns.user.v1' };

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    /* ignore corrupt storage */
  }
  const v = fallback();
  write(key, v);
  return v;
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage full or disabled: keep working in memory */
  }
}

const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);

function periodStart(period: ScorePeriod, now = new Date()): number {
  if (period === 'all') return 0;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  else d.setDate(1);
  return d.getTime();
}

/** localStorage for records, IndexedDB for audio blobs. */
export const localService: DataService = {
  async currentUser(): Promise<User> {
    return read(K.user, () => ME);
  },

  async listSounds() {
    return read<Sound[]>(K.sounds, () => SEED_SOUNDS);
  },

  async createSound(input: NewSound, audio: Blob) {
    const user = await this.currentUser();
    const id = uid();
    await putBlob(id, audio);
    const sound: Sound = {
      ...input,
      id,
      audioUrl: `idb:${id}`,
      plays: 0,
      userId: user.id,
      recordedAt: input.recordedAt ?? new Date().toISOString(),
    };
    const all = await this.listSounds();
    write(K.sounds, [...all, sound]);
    return sound;
  },

  async incrementPlays(id) {
    const all = await this.listSounds();
    write(K.sounds, all.map((s) => (s.id === id ? { ...s, plays: s.plays + 1 } : s)));
  },

  resolveAudio: resolveAudioUrl,

  async randomQuizRounds(count) {
    const all = await this.listSounds();
    const shuffled = [...all].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count).map((s) => ({ soundId: s.id }));
  },

  async addScore(points) {
    const user = await this.currentUser();
    const score: Score = { userId: user.id, username: user.username, points, period: 'week', createdAt: new Date().toISOString() };
    write(K.scores, [...read<Score[]>(K.scores, seedScores), score]);
    return score;
  },

  async leaderboard(period) {
    const since = periodStart(period);
    const totals = new Map<string, { username: string; points: number }>();
    for (const s of read<Score[]>(K.scores, seedScores)) {
      if (new Date(s.createdAt).getTime() < since) continue;
      const t = totals.get(s.userId) ?? { username: s.username, points: 0 };
      t.points += s.points;
      totals.set(s.userId, t);
    }
    return [...totals.entries()]
      .sort((a, b) => b[1].points - a[1].points)
      .map<LeaderboardRow>(([userId, t], i) => ({ rank: i + 1, userId, ...t }));
  },
};
