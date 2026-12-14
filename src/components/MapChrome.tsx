import { useState } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { useMap } from '../map/MapProvider';
import { HtmlMarker } from '../map/HtmlMarker';
import s from './ui.module.css';

export function Legend() {
  return (
    <div className={`panel ${s.legend}`} role="img" aria-label="Loudness scale: teal is quiet, about 35 dB; coral is loud, about 85 dB">
      <div className={s.legendTitle}>Loudness</div>
      <div className={s.legendBar} />
      <div className={s.legendScale}>
        <span>Quiet · 35 dB</span>
        <span>Loud · 85 dB</span>
      </div>
    </div>
  );
}

export function MapControls({ onMessage }: { onMessage?: (m: string) => void }) {
  const map = useMap();
  const [me, setMe] = useState<[number, number] | null>(null);
  const locate = () => {
    if (!navigator.geolocation) return onMessage?.('Location is not available in this browser.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        setMe(p);
        map.flyTo({ center: p, zoom: Math.max(map.getZoom(), 16.5) });
      },
      () => onMessage?.('We couldn’t get your location. Check location permissions.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };
  return (
    <>
      <div className={s.controls} role="group" aria-label="Map controls">
        <button type="button" className={`icon-btn ${s.ctrlBtn}`} onClick={locate} aria-label="Show my location">
          <LocateFixed size={20} strokeWidth={1.75} />
        </button>
        <button type="button" className={`icon-btn ${s.ctrlBtn}`} onClick={() => map.zoomIn()} aria-label="Zoom in">
          <Plus size={20} strokeWidth={1.75} />
        </button>
        <button type="button" className={`icon-btn ${s.ctrlBtn}`} onClick={() => map.zoomOut()} aria-label="Zoom out">
          <Minus size={20} strokeWidth={1.75} />
        </button>
      </div>
      {me && (
        <HtmlMarker lngLat={me} zIndex={6}>
          <div className={s.userDot} role="img" aria-label="Your location" />
        </HtmlMarker>
      )}
    </>
  );
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div aria-live="polite">
      {message && <div className={`panel ${s.toast}`}>{message}</div>}
    </div>
  );
}

export function StepIndicator({ step, label }: { step: 1 | 2 | 3; label: string }) {
  return (
    <div className={s.steps}>
      <div className={s.pills} aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`${s.pill} ${i < step ? s.done : ''} ${i === step ? s.current : ''}`} />
        ))}
      </div>
      <span className={s.stepLabel}>
        Step {step} of 3 · {label}
      </span>
    </div>
  );
}
