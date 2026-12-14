import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { Footprints, Loader2, Pause, Play, Route as RouteIcon, SkipBack, SkipForward } from 'lucide-react';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import type { Sound } from '../data';
import { useSounds } from '../hooks/useSounds';
import { useMap, useMapClick, useMapCursor, whenStyleReady } from '../map/MapProvider';
import { HtmlMarker } from '../map/HtmlMarker';
import { SoundMarkers } from '../map/SoundMarkers';
import { BackBar, StatusPill } from '../components/TopBar';
import { cumulativeLengths, haversine, ll, pointAlong, projectOnLine, sliceLine, type LngLat } from '../lib/geo';
import { nearestPlace } from '../lib/places';
import { loudnessColor } from '../lib/loudness';
import { fmtTime } from '../lib/format';
import { player } from '../audio/player';
import s from './journey.module.css';

type Phase = 'plan' | 'listening' | 'paused' | 'complete';
interface Stop {
  sound: Sound;
  along: number;
}
interface RouteData {
  line: LngLat[];
  cum: number[];
  length: number;
  stops: Stop[];
  straight: boolean;
}

const NEAR_ROUTE_M = 70;
const MAX_STOPS = 6;
const MIN_STOPS = 3;
const WALK_M_PER_MIN = 80;
const TRIGGER_M = 25;

function withTimeout<T>(p: Promise<T>, ms: number) {
  return Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

/** Walking route via public OSRM servers, falling back to a straight line. */
async function fetchRoute(a: LngLat, b: LngLat, signal: AbortSignal): Promise<{ line: LngLat[]; straight: boolean }> {
  const coords = `${a[0]},${a[1]};${b[0]},${b[1]}`;
  const urls = [
    `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coords}?overview=full&geometries=geojson`,
    `https://router.project-osrm.org/route/v1/foot/${coords}?overview=full&geometries=geojson`,
  ];
  for (const u of urls) {
    try {
      const res = await withTimeout(fetch(u, { signal }), 6000);
      if (!res.ok) continue;
      const j = await res.json();
      const c: LngLat[] | undefined = j.routes?.[0]?.geometry?.coordinates;
      if (c && c.length >= 2) return { line: [a, ...c, b], straight: false };
    } catch (e) {
      if (signal.aborted) throw e;
    }
  }
  return { line: [a, b], straight: true };
}

/** Up to 6 sounds within ~70 m of the route (at least 3), ordered along it. */
export function pickStops(sounds: Sound[], line: LngLat[], cum: number[]): Stop[] {
  const proj = sounds.map((sound) => ({ sound, ...projectOnLine([sound.lng, sound.lat], line, cum) }));
  let chosen = proj.filter((p) => p.dist <= NEAR_ROUTE_M).sort((x, y) => x.dist - y.dist).slice(0, MAX_STOPS);
  if (chosen.length < MIN_STOPS) chosen = [...proj].sort((x, y) => x.dist - y.dist).slice(0, MIN_STOPS);
  return chosen.sort((x, y) => x.along - y.along).map(({ sound, along }) => ({ sound, along }));
}

const EMPTY_LINE = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: [] as LngLat[] } };
const lineFeature = (coordinates: LngLat[]) => ({ ...EMPTY_LINE, geometry: { type: 'LineString' as const, coordinates } });

export default function Journey() {
  const map = useMap();
  const navigate = useNavigate();
  const { sounds } = useSounds();
  const ps = useSyncExternalStore(player.subscribe, player.getState);

  const [a, setA] = useState<LngLat | null>(null);
  const [b, setB] = useState<LngLat | null>(null);
  const [route, setRoute] = useState<RouteData | null>(null);
  const [routing, setRouting] = useState(false);
  const [phase, _setPhase] = useState<Phase>('plan');
  const [d, setD] = useState(0);
  const [current, setCurrent] = useState(-1);
  const [heard, setHeard] = useState<Set<string>>(new Set());
  const [walk, setWalk] = useState(false);
  const [me, setMe] = useState<LngLat | null>(null);
  const [walkMsg, setWalkMsg] = useState<string | null>(null);

  const phaseRef = useRef(phase);
  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    _setPhase(p);
  };
  const routeRef = useRef(route);
  routeRef.current = route;
  const heardRef = useRef(heard);
  heardRef.current = heard;
  const walkRef = useRef(walk);
  walkRef.current = walk;
  const eng = useRef({ d: 0, moving: false, next: 0, current: -1 });

  const aName = a ? nearestPlace(a[1], a[0]).name : null;
  const bName = b ? nearestPlace(b[1], b[0]).name : null;

  // ---------- Planning ----------
  const setPoint = useCallback(
    (p: LngLat) => {
      if (!a || (a && b)) {
        setA(p);
        setB(null);
        setRoute(null);
      } else setB(p);
    },
    [a, b],
  );
  useMapClick(phase === 'plan' ? (e) => setPoint([e.lngLat.lng, e.lngLat.lat]) : null);
  useMapCursor(phase === 'plan' ? 'crosshair' : null);

  useEffect(() => {
    if (!a || !b || !sounds.length) return;
    const ctl = new AbortController();
    setRouting(true);
    fetchRoute(a, b, ctl.signal)
      .then(({ line, straight }) => {
        const cum = cumulativeLengths(line);
        const r: RouteData = { line, cum, length: cum[cum.length - 1], stops: pickStops(sounds, line, cum), straight };
        setRoute(r);
        setRouting(false);
        const bounds = new maplibregl.LngLatBounds(a, a);
        line.forEach((p) => bounds.extend(p));
        r.stops.forEach((st) => bounds.extend([st.sound.lng, st.sound.lat]));
        const mobile = window.matchMedia('(max-width: 720px)').matches;
        map.fitBounds(bounds, {
          padding: mobile ? { top: 90, bottom: window.innerHeight * 0.6, left: 40, right: 40 } : { top: 130, bottom: 80, left: 500, right: 100 },
          maxZoom: 17.2,
          duration: 800,
        });
      })
      .catch(() => setRouting(false));
    return () => ctl.abort();
  }, [a, b, sounds, map]);

  const clear = () => {
    player.stop();
    setA(null);
    setB(null);
    setRoute(null);
    setWalk(false);
    setMe(null);
    setCurrent(-1);
    setHeard(new Set());
    setD(0);
    eng.current = { d: 0, moving: false, next: 0, current: -1 };
    setPhase('plan');
  };

  // ---------- Playback engine ----------
  const markHeard = (id: string) => setHeard((h) => (h.has(id) ? h : new Set(h).add(id)));

  const arrive = useCallback((i: number) => {
    const r = routeRef.current;
    if (!r) return;
    const st = r.stops[i];
    const e = eng.current;
    Object.assign(e, { current: i, next: i + 1, moving: false });
    if (!walkRef.current) e.d = st.along;
    setCurrent(i);
    setD(e.d);
    void player.play(st.sound.id, st.sound.audioUrl, st.sound.durationSec);
  }, []);

  const complete = useCallback(() => {
    const r = routeRef.current;
    const e = eng.current;
    const cur = r?.stops[e.current];
    if (cur) markHeard(cur.sound.id);
    e.moving = false;
    e.current = -1;
    if (r) e.d = r.length;
    setD(e.d);
    setCurrent(-1);
    setPhase('complete');
  }, []);

  // When a stop's audio ends, mark it heard and keep walking.
  useEffect(
    () =>
      player.onEnded((key) => {
        const r = routeRef.current;
        const e = eng.current;
        const st = r?.stops[e.current];
        if (!st || st.sound.id !== key) return;
        markHeard(key);
        if (phaseRef.current === 'listening' && !walkRef.current) e.moving = true;
      }),
    [],
  );

  // Animation loop: move the dot along the route between stops.
  useEffect(() => {
    if (phase !== 'listening' || walk) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const r = routeRef.current;
      const e = eng.current;
      if (r && e.moving) {
        const speed = Math.max(25, r.length / 24);
        e.d = Math.min(r.length, e.d + speed * dt);
        if (e.next < r.stops.length && e.d >= r.stops[e.next].along) arrive(e.next);
        else if (e.d >= r.length && e.next >= r.stops.length) return complete();
        else setD(e.d);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, walk, arrive, complete]);

  const start = () => {
    if (!route) return;
    player.stop();
    eng.current = { d: 0, moving: true, next: 0, current: -1 };
    setD(0);
    setCurrent(-1);
    setHeard(new Set());
    setPhase('listening');
  };

  const togglePause = () => {
    const e = eng.current;
    if (phase === 'complete') return start();
    if (phase === 'listening') {
      setPhase('paused');
      player.pause();
    } else {
      setPhase('listening');
      const st = route?.stops[e.current];
      if (st && !e.moving) void player.play(st.sound.id, st.sound.audioUrl, st.sound.durationSec);
    }
  };

  const jump = (i: number) => {
    const r = routeRef.current;
    if (!r || i < 0 || i >= r.stops.length) return;
    const e = eng.current;
    const cur = r.stops[e.current];
    if (cur && e.current !== i) markHeard(cur.sound.id);
    if (phaseRef.current !== 'listening') setPhase('listening');
    arrive(i);
  };

  const next = () => {
    const r = routeRef.current;
    if (!r) return;
    const e = eng.current;
    const i = e.current >= 0 ? e.current + 1 : e.next;
    if (i < r.stops.length) return jump(i);
    // Past the last stop: finish the walk to B.
    const cur = r.stops[e.current];
    if (cur) markHeard(cur.sound.id);
    player.stop();
    Object.assign(e, { current: -1, next: r.stops.length, moving: true });
    setCurrent(-1);
    if (walkRef.current) complete();
    else if (phaseRef.current !== 'listening') setPhase('listening');
  };

  const prev = () => {
    const e = eng.current;
    const base = e.current >= 0 ? e.current : e.next;
    jump(Math.max(0, base - 1));
  };

  // ---------- "Walk it for real" ----------
  useEffect(() => {
    if (!walk) return;
    if (!navigator.geolocation) {
      setWalkMsg('Location isn’t available in this browser.');
      setWalk(false);
      return;
    }
    eng.current.moving = false;
    setWalkMsg('Finding you…');
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const p: LngLat = [pos.coords.longitude, pos.coords.latitude];
        setMe(p);
        const r = routeRef.current;
        if (!r) return;
        const e = eng.current;
        const pr = projectOnLine(p, r.line, r.cum);
        e.d = pr.along;
        setD(pr.along);
        setWalkMsg(pr.dist > 100 ? `You’re about ${Math.round(pr.dist)} m from the route. Head towards it.` : null);
        r.stops.forEach((st, i) => {
          if (i !== e.current && !heardRef.current.has(st.sound.id) && haversine(ll(p), st.sound) <= TRIGGER_M) arrive(i);
        });
        if (haversine(ll(p), ll(r.line[r.line.length - 1])) <= TRIGGER_M) complete();
      },
      () => {
        setWalkMsg('We couldn’t get your location, so the journey will play on its own.');
        setWalk(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => {
      navigator.geolocation.clearWatch(id);
      setMe(null);
      // Back to simulated walking: carry on once the current sound finishes.
      const e = eng.current;
      const st = routeRef.current?.stops[e.current];
      e.moving = !st || player.getState().key !== st.sound.id || !player.getState().playing;
    };
  }, [walk, arrive, complete]);

  // ---------- Map layers ----------
  useEffect(() => {
    whenStyleReady(map, () => {
      if (map.getSource('journey-route')) return;
      map.addSource('journey-route', { type: 'geojson', data: EMPTY_LINE });
      map.addSource('journey-done', { type: 'geojson', data: EMPTY_LINE });
      map.addLayer({ id: 'journey-route', type: 'line', source: 'journey-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#7A807A', 'line-width': 3, 'line-dasharray': [1.5, 2] } });
      map.addLayer({ id: 'journey-done-glow', type: 'line', source: 'journey-done', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#CDEB7B', 'line-width': 14, 'line-opacity': 0.18 } });
      map.addLayer({ id: 'journey-done', type: 'line', source: 'journey-done', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#CDEB7B', 'line-width': 4 } });
    });
    return () => {
      ['journey-done', 'journey-done-glow', 'journey-route'].forEach((l) => map.getLayer(l) && map.removeLayer(l));
      ['journey-done', 'journey-route'].forEach((src) => map.getSource(src) && map.removeSource(src));
    };
  }, [map]);

  useEffect(() => {
    whenStyleReady(map, () => {
      (map.getSource('journey-route') as GeoJSONSource | undefined)?.setData(route ? lineFeature(route.line) : EMPTY_LINE);
    });
  }, [map, route]);

  useEffect(() => {
    const src = map.getSource('journey-done') as GeoJSONSource | undefined;
    src?.setData(route && phase !== 'plan' ? lineFeature(sliceLine(route.line, d, route.cum)) : EMPTY_LINE);
  }, [map, route, d, phase]);

  // ---------- Derived ----------
  const stopIds = useMemo(() => new Set(route?.stops.map((st) => st.sound.id)), [route]);
  const listeningSec = route?.stops.reduce((acc, st) => acc + st.sound.durationSec, 0) ?? 0;
  const walkMin = route ? Math.max(1, Math.round(route.length / WALK_M_PER_MIN)) : 0;
  const walker = route && phase !== 'plan' ? (walk && me ? me : pointAlong(route.line, d, route.cum)) : null;
  const curStop = route && current >= 0 ? route.stops[current] : null;
  const nextStop = route && current < 0 ? route.stops[eng.current.next] : null;
  const audioPlaying = !!curStop && ps.key === curStop.sound.id && ps.playing;

  const pill =
    phase === 'complete'
      ? 'Journey complete'
      : phase !== 'plan'
        ? 'Walk the route and listen'
        : !a
          ? 'Tap a start point'
          : !b
            ? 'Now tap an end point'
            : routing
              ? 'Finding a walking route…'
              : 'Route ready · press Start journey';

  const useCentre = () => {
    const c = map.getCenter();
    setPoint([c.lng, c.lat]);
  };

  return (
    <>
      <SoundMarkers sounds={sounds} variant="dot" hiddenIds={stopIds} dimIds={route ? 'all' : undefined} />
      <BackBar title="Sound Journey" onBack={() => navigate('/')} />
      <StatusPill icon={<RouteIcon size={20} strokeWidth={1.75} />}>{pill}</StatusPill>

      {route?.stops.map((st, i) => {
        const isCur = i === current;
        const c = loudnessColor(st.sound.db);
        return (
          <HtmlMarker key={st.sound.id} lngLat={[st.sound.lng, st.sound.lat]} zIndex={isCur ? 9 : 7}>
            <button
              type="button"
              className={`${s.stopPin} ${isCur ? s.current : ''} ${heard.has(st.sound.id) ? s.heard : ''}`}
              style={{ background: c, ['--c' as string]: c }}
              aria-label={`Stop ${i + 1}: ${st.sound.title}`}
              onClick={(e) => {
                e.stopPropagation();
                if (phase !== 'plan') jump(i);
              }}
              tabIndex={phase === 'plan' ? -1 : 0}
            >
              {i + 1}
              {isCur && <span className={s.nowLabel}>Now: {st.sound.title}</span>}
            </button>
          </HtmlMarker>
        );
      })}
      {a && (
        <HtmlMarker lngLat={a} zIndex={10}>
          <div className={`${s.pinAB} ${s.pinA}`} role="img" aria-label={`Start: ${aName}`}>A</div>
        </HtmlMarker>
      )}
      {b && (
        <HtmlMarker lngLat={b} zIndex={10}>
          <div className={`${s.pinAB} ${s.pinB}`} role="img" aria-label={`End: ${bName}`}>B</div>
        </HtmlMarker>
      )}
      {walker && (
        <HtmlMarker lngLat={walker} zIndex={11}>
          <div className={s.walker} role="img" aria-label="Your position on the route" />
        </HtmlMarker>
      )}

      <section className={`panel ${s.panel}`} aria-labelledby="journey-heading">
        {phase === 'plan' ? (
          <>
            <div>
              <p className="eyebrow">Plan a route</p>
              <h2 id="journey-heading" className={s.title}>Go on a sound journey</h2>
              <p className={s.desc}>Tap two places on the map. We’ll line up the sounds you’d hear walking between them.</p>
            </div>
            <div className={`tile ${s.fromTo}`}>
              <div className={s.ftRow}>
                <span className={`${s.badge} ${s.badgeA}`} aria-hidden="true">A</span>
                <div>
                  <div className={s.ftLabel}>From</div>
                  <div className={`${s.ftValue} ${a ? '' : s.placeholder}`}>{aName ?? 'Tap where you want to start'}</div>
                </div>
              </div>
              <div className={s.ftRow}>
                <span className={`${s.badge} ${s.badgeB}`} aria-hidden="true">B</span>
                <div>
                  <div className={s.ftLabel}>To</div>
                  <div className={`${s.ftValue} ${b ? '' : s.placeholder}`}>{bName ?? (a ? 'Now tap where you want to end' : 'Then tap where you want to end')}</div>
                </div>
              </div>
            </div>
            <button type="button" className={s.linkBtn} onClick={useCentre}>
              Set {!a || b ? 'start' : 'end'} point at map centre
            </button>

            {a && b && (
              <div className={s.stats} aria-live="polite" aria-busy={routing}>
                {routing || !route ? (
                  <p className={s.note} style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Loader2 size={16} className="spin" /> Finding a walking route…
                  </p>
                ) : (
                  <>
                    <div className={`tile ${s.stat}`}>
                      <div className={s.statLabel}>Sounds</div>
                      <div className={s.statValue}>{route.stops.length}</div>
                    </div>
                    <div className={`tile ${s.stat}`}>
                      <div className={s.statLabel}>Walk</div>
                      <div className={s.statValue}>{walkMin} min</div>
                    </div>
                    <div className={`tile ${s.stat}`}>
                      <div className={s.statLabel}>Listening</div>
                      <div className={s.statValue}>{fmtTime(listeningSec)}</div>
                    </div>
                  </>
                )}
              </div>
            )}
            {route?.straight && !routing && <p className={s.note}>Walking directions weren’t available, so this is a straight-line route.</p>}

            <div className={s.btns}>
              <button type="button" className="btn" onClick={clear} disabled={!a}>
                Clear
              </button>
              <button type="button" className={`btn ${route && !routing ? 'btn-primary' : ''}`} onClick={start} disabled={!route || routing}>
                <Play size={16} fill="currentColor" strokeWidth={0} /> Start journey
              </button>
            </div>
          </>
        ) : (
          route && (
            <>
              <div className={s.lHead}>
                <div style={{ minWidth: 0 }}>
                  <p className={`eyebrow ${phase === 'complete' ? 'lime' : ''}`}>
                    {phase === 'complete' ? 'Journey complete' : phase === 'paused' ? 'Paused' : 'On your journey'}
                  </p>
                  <h2 id="journey-heading" className={s.route}>
                    {aName} → {bName}
                  </h2>
                  <p className={s.routeSub}>
                    {route.stops.length} sounds · {walkMin} min walk
                  </p>
                </div>
                <button type="button" className="btn" onClick={clear}>
                  New route
                </button>
              </div>

              <div className={s.now} aria-live="polite">
                <div className={s.nowRow}>
                  <span className={`${s.eq} ${audioPlaying ? s.on : ''}`} aria-hidden="true">
                    <span /><span /><span /><span />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    {phase === 'complete' ? (
                      <>
                        <div className={s.nowTitle}>You made it to {bName}</div>
                        <div className={s.nowSub}>You heard {heard.size} sound{heard.size === 1 ? '' : 's'} along the way</div>
                      </>
                    ) : curStop ? (
                      <>
                        <div className={s.nowTitle}>Now: {curStop.sound.title}</div>
                        <div className={s.nowSub}>
                          {curStop.sound.placeName} · {curStop.sound.db} dB
                          {ps.key === curStop.sound.id ? ` · ${fmtTime(ps.currentTime)} / ${fmtTime(ps.duration || curStop.sound.durationSec)}` : ''}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className={s.nowTitle}>{nextStop ? `Walking to ${nextStop.sound.title}` : `Heading to ${bName}`}</div>
                        <div className={s.nowSub}>{walk ? 'Sounds play when you’re within 25 m' : 'Listen as you go'}</div>
                      </>
                    )}
                  </div>
                </div>
                <div className={s.progress} role="progressbar" aria-label="Journey progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((d / route.length) * 100)}>
                  <div className={s.progressFill} style={{ width: `${(d / route.length) * 100}%` }} />
                </div>
                <div className={s.ctrls}>
                  <button type="button" className="icon-btn" onClick={prev} aria-label="Previous sound" disabled={phase === 'complete'}>
                    <SkipBack size={18} fill="currentColor" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    className="play-btn lg"
                    onClick={togglePause}
                    aria-label={phase === 'listening' ? 'Pause journey' : phase === 'complete' ? 'Replay journey' : 'Resume journey'}
                  >
                    {phase === 'listening' ? <Pause size={24} fill="currentColor" strokeWidth={0} /> : <Play size={24} fill="currentColor" strokeWidth={0} style={{ marginLeft: 3 }} />}
                  </button>
                  <button type="button" className="icon-btn" onClick={next} aria-label="Next sound" disabled={phase === 'complete'}>
                    <SkipForward size={18} fill="currentColor" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              <ol className={s.stops} aria-label="Stops">
                {route.stops.map((st, i) => {
                  const isCur = i === current;
                  const wasHeard = heard.has(st.sound.id);
                  const c = loudnessColor(st.sound.db);
                  return (
                    <li key={st.sound.id}>
                      <button type="button" className={`${s.stopBtn} ${isCur ? s.current : ''}`} onClick={() => jump(i)} aria-current={isCur ? 'true' : undefined}>
                        <span className={`${s.num} ${isCur ? s.outline : ''}`} style={{ background: c, ['--c' as string]: c }}>{i + 1}</span>
                        <span style={{ minWidth: 0 }}>
                          <span className={s.stopTitle} style={{ display: 'block' }}>{st.sound.title}</span>
                          <span className={s.stopSub}>{st.sound.placeName} · {st.sound.db} dB</span>
                        </span>
                        <span className={`${s.stopState} ${isCur ? s.nowTag : ''}`}>{isCur ? 'Now' : wasHeard ? 'Heard' : ''}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              {phase !== 'complete' && (
                <button type="button" className="btn" aria-pressed={walk} onClick={() => setWalk((w) => !w)}>
                  <Footprints size={18} strokeWidth={1.75} /> {walk ? 'Stop using my location' : 'Walk it for real'}
                </button>
              )}
              {walkMsg && <p className={s.note} role="status">{walkMsg}</p>}
            </>
          )
        )}
      </section>
    </>
  );
}
