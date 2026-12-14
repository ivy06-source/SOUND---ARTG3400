import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lightbulb, MapPin, RotateCcw, Trophy } from 'lucide-react';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import { data } from '../data';
import { useSounds } from '../hooks/useSounds';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { usePeaks } from '../hooks/usePeaks';
import { useMap, useMapClick, useMapCursor, whenStyleReady } from '../map/MapProvider';
import { HtmlMarker } from '../map/HtmlMarker';
import { BackBar, TopRight } from '../components/TopBar';
import { PlayButton } from '../components/PlayButton';
import { Waveform } from '../components/Waveform';
import { haversine } from '../lib/geo';
import { fmtClock, fmtDate, fmtNum, fmtTime } from '../lib/format';
import { loudnessColor } from '../lib/loudness';
import { player } from '../audio/player';
import s from './game.module.css';

const ROUNDS = 5;
const KEY = 'dns.quiz.v1';

interface Result {
  soundId: string;
  guess: [number, number];
  metres: number;
  points: number;
}
interface Game {
  ids: string[];
  round: number;
  results: Result[];
  saved: boolean;
}

export const pointsFor = (m: number) => Math.round(Math.max(0, 1000 - 1.6 * m) / 10) * 10;
export function rating(m: number) {
  if (m < 60) return 'Spot on!';
  if (m < 180) return 'So close';
  if (m < 400) return 'Not bad';
  return 'Keep listening';
}

const loadGame = (): Game | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

export default function Quiz() {
  const map = useMap();
  const navigate = useNavigate();
  const { byId, sounds, loading } = useSounds();
  const [game, setGame] = useState<Game | null>(loadGame);
  const [guess, setGuess] = useState<[number, number] | null>(null);
  const [hint, setHint] = useState(false);

  const newGame = useCallback(async () => {
    const rounds = await data.randomQuizRounds(ROUNDS);
    setGame({ ids: rounds.map((r) => r.soundId), round: 0, results: [], saved: false });
    setGuess(null);
    setHint(false);
    map.easeTo({ center: [-71.0892, 42.3398], zoom: 16.2, duration: 600 });
  }, [map]);

  // Start a fresh game unless there's an unfinished one from this session.
  useEffect(() => {
    if (loading) return;
    if (!game || game.results.length >= game.ids.length || game.ids.some((id) => !byId(id))) void newGame();
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (game) sessionStorage.setItem(KEY, JSON.stringify(game));
  }, [game]);

  const sound = game ? byId(game.ids[game.round]) : undefined;
  const result = game?.results[game.round];
  const revealed = !!result;
  const total = game?.results.reduce((a, r) => a + r.points, 0) ?? 0;
  const isLast = !!game && game.round >= game.ids.length - 1;
  const finished = revealed && isLast;

  const p = useAudioPlayer(sound ? { key: sound.id, audioUrl: sound.audioUrl, durationSec: sound.durationSec } : null);
  const peaks = usePeaks(sound?.audioUrl, 64);

  useMapClick(revealed ? null : (e) => setGuess([e.lngLat.lng, e.lngLat.lat]));
  useMapCursor(revealed ? null : 'crosshair');

  const submit = () => {
    if (!game || !sound || !guess) return;
    const metres = Math.round(haversine({ lng: guess[0], lat: guess[1] }, sound));
    const r: Result = { soundId: sound.id, guess, metres, points: pointsFor(metres) };
    const results = [...game.results, r];
    const done = game.round >= game.ids.length - 1;
    setGame({ ...game, results, saved: game.saved || done });
    if (done && !game.saved) void data.addScore(results.reduce((a, x) => a + x.points, 0));
    const bounds = new maplibregl.LngLatBounds(guess, guess).extend([sound.lng, sound.lat]);
    const mobile = window.matchMedia('(max-width: 720px)').matches;
    map.fitBounds(bounds, {
      padding: mobile ? { top: 140, bottom: 420, left: 50, right: 50 } : { top: 160, bottom: 440, left: 160, right: 160 },
      maxZoom: 17.5,
      duration: 900,
    });
  };

  const next = () => {
    if (!game) return;
    if (finished) return void newGame();
    const round = game.round + 1;
    setGame({ ...game, round });
    setGuess(null);
    setHint(false);
    const nextSound = byId(game.ids[round]);
    if (nextSound) void player.play(nextSound.id, nextSound.audioUrl, nextSound.durationSec);
  };

  // Dashed line from guess to answer.
  const line = useMemo(
    () => (revealed && sound && result ? [result.guess, [sound.lng, sound.lat] as [number, number]] : null),
    [revealed, sound, result],
  );
  useEffect(() => {
    if (!line) return;
    const geo = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: line } };
    whenStyleReady(map, () => {
      const src = map.getSource('quiz-line') as GeoJSONSource | undefined;
      if (src) src.setData(geo);
      else {
        map.addSource('quiz-line', { type: 'geojson', data: geo });
        map.addLayer({
          id: 'quiz-line',
          type: 'line',
          source: 'quiz-line',
          paint: { 'line-color': '#F2F4EF', 'line-width': 2, 'line-dasharray': [2, 2] },
        });
      }
    });
    return () => {
      if (map.getLayer('quiz-line')) map.removeLayer('quiz-line');
      if (map.getSource('quiz-line')) map.removeSource('quiz-line');
    };
  }, [map, line]);

  const shownGuess = result?.guess ?? guess;

  return (
    <>
      <BackBar title="Sound Quiz" onBack={() => navigate('/')} />
      <TopRight label="Quiz progress">
        <div className={s.roundWrap}>
          <span>Round</span>
          <span className={s.dots} role="img" aria-label={`Round ${(game?.round ?? 0) + 1} of ${game?.ids.length ?? ROUNDS}`}>
            {(game?.ids ?? Array(ROUNDS).fill('')).map((_, i) => (
              <span key={i} className={`${s.rdot} ${i < (game?.round ?? 0) ? s.done : ''} ${i === game?.round ? s.cur : ''}`} />
            ))}
          </span>
          <span className={s.vsep} />
          <span>Score</span>
          <span className={s.score} aria-live="polite">{fmtNum(total)}</span>
        </div>
        <Link to="/leaderboard" className="btn" aria-label="Leaderboard">
          <Trophy size={18} strokeWidth={1.75} /> <span className="hide-sm">Leaderboard</span>
        </Link>
      </TopRight>

      {shownGuess && (
        <HtmlMarker lngLat={shownGuess} zIndex={8}>
          <div className={s.guessPin}>
            <span className={s.label}>Your guess</span>
          </div>
        </HtmlMarker>
      )}
      {revealed && sound && (
        <HtmlMarker lngLat={[sound.lng, sound.lat]} zIndex={9}>
          <div className={s.answerPin}>
            <span className={s.label}>Recorded here</span>
            <span className={s.answerCore} />
          </div>
        </HtmlMarker>
      )}

      <section className={`panel ${s.quizCard}`} aria-live="polite" aria-label="Quiz">
        {!sound ? (
          <p className={s.tapHint}>{sounds.length === 0 && !loading ? 'There are no sounds to quiz on yet.' : 'Loading sounds…'}</p>
        ) : !revealed ? (
          <>
            <div className={s.qHead}>
              <div>
                <p className="eyebrow">Mystery sound {game!.round + 1}</p>
                <h2 className={s.qTitle}>Where was this recorded?</h2>
              </div>
              <button type="button" className="btn" aria-pressed={hint} onClick={() => setHint((h) => !h)}>
                <Lightbulb size={18} strokeWidth={1.75} /> Hint
              </button>
            </div>
            {hint && <p className={s.hintText}>{sound.hint ?? `It’s a ${sound.soundLevel} ${sound.category?.toLowerCase() ?? ''} sound.`}</p>}
            <div className={s.player}>
              <PlayButton size="lg" playing={p.playing} loading={p.loading} onClick={p.toggle} label={`mystery sound ${game!.round + 1}`} />
              <Waveform peaks={peaks} progress={p.progress} duration={p.duration} height={56} onSeek={(f) => (p.isCurrent ? p.seek(f * p.duration) : p.play())} label="Seek mystery sound" />
              <span className={s.time}>{fmtTime(p.currentTime)} / {fmtTime(p.duration)}</span>
            </div>
            <div className={s.qFoot}>
              <div className={s.tapHint}>
                <MapPin size={20} strokeWidth={1.75} />
                <span>
                  {guess ? 'Guess placed. Tap again to move it.' : 'Tap the map to place your guess'}
                  <br />
                  <button
                    type="button"
                    className={s.linkBtn}
                    onClick={() => {
                      const c = map.getCenter();
                      setGuess([c.lng, c.lat]);
                    }}
                  >
                    Guess at map centre
                  </button>
                </span>
              </div>
              <button type="button" className={`btn ${guess ? 'btn-primary' : ''} ${s.submit}`} disabled={!guess} onClick={submit}>
                Submit guess
              </button>
            </div>
          </>
        ) : (
          <>
            <div className={s.resultTop}>
              <div>
                <p className="eyebrow lime">{rating(result!.metres)}</p>
                <p className={s.metres}>
                  {fmtNum(result!.metres)} m<small>away</small>
                </p>
              </div>
              <div>
                <p className={s.pointsLabel}>{finished ? `Final score ${fmtNum(total)}` : 'Points'}</p>
                <p className={s.points}>+{fmtNum(result!.points)}</p>
              </div>
            </div>
            <div className={`tile ${s.soundInfo}`}>
              <span className={s.soundDot} style={{ background: loudnessColor(sound.db) }} aria-hidden="true" />
              <div>
                <div className={s.infoTitle}>{sound.title}</div>
                <div className={s.infoSub}>
                  {sound.placeName} · {sound.db} dB · {fmtDate(sound.recordedAt)}, {fmtClock(sound.recordedAt)}
                </div>
              </div>
            </div>
            <div className={s.btnRow}>
              <button type="button" className="btn" onClick={() => navigate(`/?sound=${sound.id}`)}>
                Explore this spot
              </button>
              <button type="button" className="btn btn-primary" onClick={next} data-autofocus>
                {finished ? (
                  <>
                    <RotateCcw size={18} strokeWidth={2} /> Play again
                  </>
                ) : (
                  <>
                    Next sound <ArrowRight size={18} strokeWidth={2} />
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
