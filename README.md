# Discover Northeastern Sound

An interactive sound map of Northeastern University's Boston campus. Every point on the map is a recording made at that spot. You can explore sounds, add your own, play a "guess where" quiz, and go on sound journeys between two places.

The high-fidelity designs are the PNGs in the repo root.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
```

## Deploy to GitHub Pages

`.github/workflows/deploy.yml` builds the app and publishes it on every push to `main`.

1. Push this repo to GitHub.
2. On GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The first run takes about a minute. The site is then at `https://<user>.github.io/<repo-name>/`.

The build uses the repo name as its base path, so a renamed repo or fork still works.

## Stack

- React 18 + TypeScript + Vite, CSS modules (tokens and primitives in `src/index.css`)
- MapLibre GL with a custom dark style on OpenFreeMap vector tiles (`src/map/style.ts`)
- React Router: `/`, `/add`, `/quiz`, `/leaderboard`, `/journey`
- Walking routes from public OSRM servers, falling back to a straight line

## Structure

| Path | What it is |
| --- | --- |
| `src/data/` | `DataService` interface, local implementation (localStorage + IndexedDB for audio), seed data |
| `src/audio/player.ts` | One shared `<audio>` element, so only one sound plays at a time |
| `src/audio/synth.ts` | Generates audio for the seed sounds, so the demo needs no hosted files |
| `src/hooks/` | `useSounds`, `useAudioPlayer`, `useRecorder` (MediaRecorder + AnalyserNode), `usePeaks` |
| `src/map/` | Map provider, React-portal markers, loudness markers with screen-blended glows |
| `src/pages/` | Explore, Add Sound (3 steps), Quiz, Leaderboard, Journey |

## Swapping in Supabase

Implement `DataService` (`src/data/service.ts`) with Supabase, then point `src/data/index.ts` at it:

- `sounds` table matching the `Sound` type
- audio in a Storage bucket; `audioUrl` becomes the public URL
- `scores` table matching `Score`
- the leaderboard sums points per user since the start of the week, month or all time

The seed sounds use `synth:` URLs. Replace them with real recordings when you have them.

## Notes

- dB values are rough estimates from phone microphones. A recording's measured level is clamped to the range of the Quiet, Normal or Loud level the user picks.
- Keyboard users can place pins with the "… at map centre" buttons on the Add, Quiz and Journey screens.
