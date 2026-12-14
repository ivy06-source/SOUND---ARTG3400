import { useMemo, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, Loader2, MapPin, X } from 'lucide-react';
import { useMap, useMapClick, useMapCursor } from '../../map/MapProvider';
import { HtmlMarker } from '../../map/HtmlMarker';
import { StepIndicator } from '../../components/MapChrome';
import { PlayButton } from '../../components/PlayButton';
import { Waveform } from '../../components/Waveform';
import { useAudioPlayer } from '../../hooks/useAudioPlayer';
import { useSounds } from '../../hooks/useSounds';
import { useEscape } from '../../hooks/useEscape';
import { placeholderPeaks } from '../../audio/peaks';
import { nearestPlace } from '../../lib/places';
import { dbForLevel } from '../../lib/loudness';
import { fmtTime } from '../../lib/format';
import type { SoundLevel } from '../../data';
import type { Draft } from './AddSound';
import { LevelSelect } from './RecordStep';
import s from './add.module.css';

interface Props {
  draft: Draft;
  level: SoundLevel;
  onLevel: (l: SoundLevel) => void;
  onBack: () => void;
  onClose: () => void;
  onPosted: (id: string) => void;
}

export function PinStep({ draft, level, onLevel, onBack, onClose, onPosted }: Props) {
  const map = useMap();
  const { create } = useSounds();
  const [pin, setPin] = useState<[number, number]>(() => {
    const c = map.getCenter();
    return [c.lng, c.lat];
  });
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState(false);

  const place = nearestPlace(pin[1], pin[0]).name;
  const p = useAudioPlayer({ key: `draft:${draft.url}`, audioUrl: draft.url, durationSec: draft.durationSec });
  const peaks = useMemo(() => (draft.peaks ?? placeholderPeaks(draft.url, 40)).slice(0, 40), [draft]);

  useMapClick((e) => setPin([e.lngLat.lng, e.lngLat.lat]));
  useMapCursor('crosshair');
  useEscape(onClose);

  const post = async () => {
    if (!title.trim()) {
      setTitleError(true);
      document.getElementById('pin-title')?.focus();
      return;
    }
    setPosting(true);
    setError(null);
    p.stop();
    try {
      const sound = await create(
        {
          title: title.trim(),
          placeName: place,
          lat: pin[1],
          lng: pin[0],
          db: dbForLevel(level, draft.measuredDb),
          soundLevel: level,
          durationSec: Math.max(1, Math.round(draft.durationSec)),
          note: note.trim() || undefined,
        },
        draft.blob,
      );
      onPosted(sound.id);
    } catch {
      setError('Your sound couldn’t be saved. Check your connection and storage space, then try again.');
      setPosting(false);
    }
  };

  return (
    <>
      <HtmlMarker lngLat={pin} zIndex={10}>
        <div className={s.pin}>
          <span className={`${s.pinRing} ${s.dashed}`} />
          <span className={s.pinRing} />
          <span className={s.pinDot} />
          <span className={s.pinLabel}>Your sound · {place}</span>
        </div>
      </HtmlMarker>

      <section className={`panel ${s.side}`} aria-labelledby="pin-heading">
        <div className={s.sideHead}>
          <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <h2 id="pin-heading" className={s.sideTitle}>Pin your sound</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className={s.mini}>
          <PlayButton size="sm" playing={p.playing} loading={p.loading} onClick={p.toggle} label={draft.name} />
          <div className={s.miniBody}>
            <div className={s.miniTop}>
              <span>{draft.name}</span>
              <span style={{ color: 'var(--text-2)', fontVariantNumeric: 'tabular-nums' }}>
                {p.isCurrent ? `${fmtTime(p.currentTime)} / ` : ''}
                {fmtTime(draft.durationSec)}
              </span>
            </div>
            <Waveform peaks={peaks} height={30} gap={2} progress={p.progress} />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="pin-title">Title</label>
          <input
            id="pin-title"
            className="input"
            placeholder="e.g. Birds near Snell"
            value={title}
            maxLength={60}
            aria-invalid={titleError}
            aria-describedby={titleError ? 'pin-title-err' : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              if (e.target.value.trim()) setTitleError(false);
            }}
          />
          {titleError && (
            <p id="pin-title-err" style={{ color: '#ffb3aa', fontSize: 13, marginTop: 6 }}>Give your sound a title.</p>
          )}
        </div>

        <div className={`tile ${s.locRow}`}>
          <span className={s.locIcon} aria-hidden="true">
            <MapPin size={20} strokeWidth={1.75} />
          </span>
          <div>
            <div className={s.locName} aria-live="polite">Near {place}</div>
            <div className={s.locSub}>Tap anywhere on the map to move the pin</div>
            <button
              type="button"
              className={s.linkBtn}
              onClick={() => {
                const c = map.getCenter();
                setPin([c.lng, c.lat]);
              }}
            >
              Move pin to map centre
            </button>
          </div>
        </div>

        {draft.source === 'upload' && <LevelSelect id="pin-level" level={level} onLevel={onLevel} />}

        <div>
          <label className="field-label" htmlFor="pin-note">
            What were you hearing? <span className="opt">(optional)</span>
          </label>
          <textarea
            id="pin-note"
            className="input"
            placeholder="A short note for other listeners"
            value={note}
            maxLength={240}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className={s.grow} />

        {error && (
          <div className="error-msg" role="alert">
            <AlertCircle size={18} strokeWidth={1.75} style={{ flex: 'none', marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <button type="button" className="btn btn-primary btn-block" onClick={post} disabled={posting}>
          {posting ? <Loader2 size={18} className="spin" /> : <Check size={18} strokeWidth={2.25} />}
          {posting ? 'Posting…' : 'Post sound'}
        </button>
        <StepIndicator step={3} label="Pin to map" />
      </section>
    </>
  );
}
