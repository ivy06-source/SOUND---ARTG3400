import type { Score, Sound } from './types';
import { levelForDb } from '../lib/loudness';

type SeedSound = Omit<Sound, 'soundLevel' | 'userId' | 'audioUrl'> & { kind: string };

// Seed recordings. Audio is generated in the browser (see audio/synth.ts) so the
// demo works without hosting files; swap `audioUrl` for real recordings later.
const RAW: SeedSound[] = [
  { id: 's01', kind: 'birds', title: 'Birds near Snell', placeName: 'Snell Library steps', lat: 42.33852, lng: -71.08818, category: 'Nature', db: 52, durationSec: 48, recordedAt: '2026-11-14T07:42:00-05:00', plays: 326, note: 'Sparrows and a few pigeons on the library steps before the morning crowd arrives.', hint: 'Early morning on some very popular steps.' },
  { id: 's02', kind: 'crowd', title: 'Lunch rush at Curry', placeName: 'Curry Student Center', lat: 42.33918, lng: -71.08752, category: 'People', db: 71, durationSec: 42, recordedAt: '2026-11-18T12:18:00-05:00', plays: 211, note: 'Trays, chatter and the long line for the food court at quarter past noon.', hint: 'Where half of campus goes to eat.' },
  { id: 's03', kind: 'music', title: 'Afterhours open mic', placeName: 'Afterhours', lat: 42.33893, lng: -71.08702, category: 'Music', db: 68, durationSec: 55, recordedAt: '2026-11-07T21:05:00-05:00', plays: 148, note: 'Someone tuning a guitar between sets. The room got quiet for this one.', hint: 'A late-night venue tucked inside a busy building.' },
  { id: 's04', kind: 'park', title: 'Frisbee on Centennial', placeName: 'Centennial Common', lat: 42.33772, lng: -71.08968, category: 'People', db: 56, durationSec: 38, recordedAt: '2026-10-02T16:30:00-04:00', plays: 97, note: 'A pickup game on the grass, plus a speaker playing somewhere nearby.', hint: 'The big lawn in the middle of campus.' },
  { id: 's05', kind: 'water', title: 'Fountain at Krentzman', placeName: 'Krentzman Quad', lat: 42.33915, lng: -71.0887, category: 'Nature', db: 41, durationSec: 44, recordedAt: '2026-10-21T10:12:00-04:00', plays: 184, note: 'Running water drowns out Huntington Ave if you stand close enough.', hint: 'A small quad surrounded by brick halls.' },
  { id: 's06', kind: 'hum', title: 'ISEC atrium hum', placeName: 'ISEC atrium', lat: 42.33781, lng: -71.08682, category: 'Indoors', db: 46, durationSec: 40, recordedAt: '2026-11-03T09:50:00-05:00', plays: 76, note: 'Air handling, footsteps on the stairs, a door that never quite closes.', hint: 'A tall glass building full of engineers.' },
  { id: 's07', kind: 'bridge', title: 'Wind on the ISEC bridge', placeName: 'ISEC bridge', lat: 42.3372, lng: -71.08785, category: 'Transit', db: 60, durationSec: 46, recordedAt: '2026-11-21T17:20:00-05:00', plays: 133, note: 'Gusts over the tracks and a commuter train passing underneath.', hint: 'You are standing above the rails.' },
  { id: 's08', kind: 'arena', title: 'Hockey warmups', placeName: 'Matthews Arena', lat: 42.34112, lng: -71.08502, category: 'Sports', db: 84, durationSec: 50, recordedAt: '2026-11-28T18:55:00-05:00', plays: 402, note: 'Pucks off the boards and a crowd that showed up early.', hint: 'The oldest indoor ice hockey arena still in use.' },
  { id: 's09', kind: 'crowd', title: 'Between classes in Ell', placeName: 'Ell Hall', lat: 42.33962, lng: -71.08818, category: 'People', db: 62, durationSec: 36, recordedAt: '2026-11-12T10:58:00-05:00', plays: 88, note: 'Two minutes before the hour, everyone moving at once.', hint: 'A hallway with an auditorium at one end.' },
  { id: 's10', kind: 'music', title: 'Busker on Forsyth', placeName: 'Forsyth St', lat: 42.33935, lng: -71.09042, category: 'Music', db: 64, durationSec: 52, recordedAt: '2026-10-15T15:10:00-04:00', plays: 159, note: 'Guitar and a little amp by the crosswalk.', hint: 'A side street on the west edge of campus.' },
  { id: 's11', kind: 'train', title: 'Green Line arriving', placeName: 'Huntington Ave Green Line stop', lat: 42.34022, lng: -71.0887, category: 'Transit', db: 78, durationSec: 44, recordedAt: '2026-11-19T08:22:00-05:00', plays: 267, note: 'The E train squealing into the stop, bell and all.', hint: 'A street-level stop on the E branch.' },
  { id: 's12', kind: 'train', title: 'Orange Line platform', placeName: 'Ruggles Station', lat: 42.33645, lng: -71.0892, category: 'Transit', db: 76, durationSec: 48, recordedAt: '2026-11-25T17:45:00-05:00', plays: 241, note: 'Announcements echo under the roof while the train pulls in.', hint: 'A big station on the south side of campus.' },
  { id: 's13', kind: 'traffic', title: 'Ruggles bus loop', placeName: 'Ruggles Station busway', lat: 42.33682, lng: -71.08852, category: 'Transit', db: 72, durationSec: 40, recordedAt: '2026-10-29T13:05:00-04:00', plays: 64, note: 'Buses idling and pulling out every minute or so.', hint: 'Lots of buses wait here.' },
  { id: 's14', kind: 'traffic', title: 'Columbus Ave traffic', placeName: 'Columbus Ave', lat: 42.33602, lng: -71.08642, category: 'Street', db: 74, durationSec: 42, recordedAt: '2026-11-09T18:15:00-05:00', plays: 112, note: 'Evening traffic and one very impatient horn.', hint: 'A wide avenue that crosses the south edge of campus.' },
  { id: 's15', kind: 'pond', title: 'Geese in the Fens', placeName: 'Back Bay Fens', lat: 42.34152, lng: -71.09355, category: 'Nature', db: 44, durationSec: 50, recordedAt: '2026-10-11T08:05:00-04:00', plays: 139, note: 'Water, reeds and a few geese arguing by the Muddy River.', hint: 'Green space along a river, just off campus.' },
  { id: 's16', kind: 'traffic', title: 'Huntington at rush hour', placeName: 'Huntington Ave', lat: 42.34052, lng: -71.08962, category: 'Street', db: 80, durationSec: 44, recordedAt: '2026-11-20T17:32:00-05:00', plays: 198, note: 'Cars, a siren far off and the Green Line sharing the road.', hint: 'The main avenue on the north side of campus.' },
];

export const SEED_SOUNDS: Sound[] = RAW.map(({ kind, ...s }) => ({
  ...s,
  soundLevel: levelForDb(s.db),
  userId: 'seed',
  audioUrl: `synth:${kind}:${parseInt(s.id.slice(1), 10)}:${s.durationSec}`,
}));

export const ME = { id: 'me', username: 'Biak_C' };

export function seedScores(now = new Date()): Score[] {
  const startOfWeek = new Date(now);
  startOfWeek.setHours(0, 0, 0, 0);
  startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7));
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisWeek = new Date(Math.max(startOfWeek.getTime() + 3600e3, now.getTime() - 3600e3)).toISOString();
  const thisMonth = new Date(Math.max(startOfMonth.getTime() + 3600e3, startOfWeek.getTime() - 86400e3)).toISOString();
  const longAgo = new Date(now.getTime() - 75 * 86400e3).toISOString();

  const s = (userId: string, username: string, points: number, createdAt: string): Score => ({
    userId, username, points, createdAt, period: 'all',
  });
  return [
    // This week
    s('u1', 'Katie_N', 1400, thisWeek),
    s('u2', 'Alex_S', 1200, thisWeek),
    s(ME.id, ME.username, 900, thisWeek),
    s('u3', 'Jessica_J', 500, thisWeek),
    s('u4', 'Van_D', 200, thisWeek),
    // Earlier this month
    s('u2', 'Alex_S', 2300, thisMonth),
    s('u5', 'Priya_K', 3100, thisMonth),
    s('u6', 'Mo_R', 1650, thisMonth),
    s('u3', 'Jessica_J', 1900, thisMonth),
    // Earlier in the year
    s('u7', 'Sam_T', 7400, longAgo),
    s('u5', 'Priya_K', 4200, longAgo),
    s('u1', 'Katie_N', 3600, longAgo),
    s('u4', 'Van_D', 5100, longAgo),
  ];
}
