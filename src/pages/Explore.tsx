import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { HelpCircle, Info, Plus, Route as RouteIcon, X } from 'lucide-react';
import { useSounds } from '../hooks/useSounds';
import { useMap, useMapClick } from '../map/MapProvider';
import { SoundMarkers } from '../map/SoundMarkers';
import { BrandBar, TopRight } from '../components/TopBar';
import { SoundCard } from '../components/SoundCard';
import { Legend, MapControls, Toast } from '../components/MapChrome';
import { Dialog } from '../components/Dialog';
import { useEscape } from '../hooks/useEscape';
import { stopAllAudio } from '../hooks/useAudioPlayer';
import type { Sound } from '../data';

const isMobile = () => window.matchMedia('(max-width: 720px)').matches;

export default function Explore() {
  const { sounds, byId, error } = useSounds();
  const map = useMap();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('sound');
  const selected = byId(selectedId);
  const [about, setAbout] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 4000);
  };

  const reveal = useCallback(
    (s: Sound, force = false) => {
      const pt = map.project([s.lng, s.lat]);
      const c = map.getContainer();
      const hidden = pt.x < 420 || pt.x > c.clientWidth - 60 || pt.y < 100 || pt.y > c.clientHeight - 60;
      if (force || hidden || isMobile()) {
        map.easeTo({
          center: [s.lng, s.lat],
          zoom: Math.max(map.getZoom(), 16.5),
          offset: isMobile() ? [0, -c.clientHeight * 0.22] : [180, 0],
          duration: 700,
        });
      }
    },
    [map],
  );

  const select = (s: Sound) => {
    if (s.id !== selectedId) stopAllAudio();
    setParams({ sound: s.id }, { replace: !!selectedId });
    reveal(s);
  };

  const close = useCallback(() => {
    stopAllAudio();
    setParams({}, { replace: true });
  }, [setParams]);

  // Deep links (from the quiz, or after posting): centre on the sound once.
  const revealed = useRef<string | null>(null);
  useEffect(() => {
    if (selected && revealed.current !== selected.id) {
      revealed.current = selected.id;
      reveal(selected, true);
    }
  }, [selected, reveal]);

  useMapClick(selected ? close : null);
  useEscape(close, !!selected && !about);

  return (
    <>
      <SoundMarkers sounds={sounds} selectedId={selectedId} onSelect={select} />
      <BrandBar />
      <TopRight label="Main">
        <Link to="/add" className="btn btn-primary">
          <Plus size={18} strokeWidth={2} /> Add Sound
        </Link>
        <Link to="/journey" className="btn btn-ghost">
          <RouteIcon size={18} strokeWidth={1.75} className="hide-sm" /> Journey
        </Link>
        <Link to="/quiz" className="btn btn-ghost">
          <HelpCircle size={18} strokeWidth={1.75} className="hide-sm" /> Quiz
        </Link>
        <button type="button" className="btn btn-ghost" onClick={() => setAbout(true)}>
          <Info size={18} strokeWidth={1.75} className="hide-sm" /> About
        </button>
      </TopRight>

      {selected && <SoundCard key={selected.id} sound={selected} onClose={close} />}

      <Legend />
      <MapControls onMessage={flash} />
      <Toast message={error ? 'Sounds could not be loaded. Refresh to try again.' : toast} />

      {about && (
        <Dialog labelledBy="about-title" onClose={() => setAbout(false)} width={520}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <p className="eyebrow">About</p>
              <h2 id="about-title" style={{ fontSize: 28, marginTop: 6 }}>Discover Northeastern Sound</h2>
            </div>
            <button type="button" className="icon-btn" onClick={() => setAbout(false)} aria-label="Close about">
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>
          <p style={{ color: 'var(--text-2)' }}>
            A shared sound map of Northeastern’s Boston campus. Every point is a recording made at that spot: birds on the
            library steps, the Green Line squealing into Huntington, the lunch rush at Curry.
          </p>
          <ul style={{ color: 'var(--text-body)', paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
            <li><strong>Explore</strong>: tap a point to listen. Colours and glows show how loud it was.</li>
            <li><strong>Add Sound</strong>: record or upload up to 3 minutes, then pin it where you heard it.</li>
            <li><strong>Quiz</strong>: listen to five mystery sounds and guess where they were recorded.</li>
            <li><strong>Journey</strong>: pick two places and hear the campus between them.</li>
          </ul>
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>
            dB values are estimates from phone microphones. Map data © OpenStreetMap contributors, tiles by OpenFreeMap.
          </p>
        </Dialog>
      )}
    </>
  );
}
