import { X } from 'lucide-react';
import type { Sound } from '../data';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { usePeaks } from '../hooks/usePeaks';
import { useSounds } from '../hooks/useSounds';
import { fmtClock, fmtDate, fmtNum, fmtTime } from '../lib/format';
import { PlayButton } from './PlayButton';
import { Waveform } from './Waveform';
import s from './ui.module.css';

export function SoundCard({ sound, onClose }: { sound: Sound; onClose: () => void }) {
  const { countPlay } = useSounds();
  const p = useAudioPlayer(
    { key: sound.id, audioUrl: sound.audioUrl, durationSec: sound.durationSec },
    { onFirstPlay: () => void countPlay(sound.id) },
  );
  const peaks = usePeaks(sound.audioUrl, 48);

  return (
    <section className={`panel ${s.soundCard}`} aria-labelledby="sound-card-title">
      <div className={s.cardHead}>
        <div>
          <h2 id="sound-card-title" className={s.cardTitle}>{sound.title}</h2>
          <p className={s.cardPlace}>{sound.placeName} · {sound.db} dB</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close sound">
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>

      <div className={s.playerBox}>
        <Waveform peaks={peaks} progress={p.progress} duration={p.duration} onSeek={(f) => (p.isCurrent ? p.seek(f * p.duration) : p.play())} label={`Seek ${sound.title}`} />
        <div className={s.playerRow}>
          <PlayButton playing={p.playing} loading={p.loading} onClick={p.toggle} label={sound.title} />
          <div className={s.track} aria-hidden="true">
            <div className={s.trackFill} style={{ width: `${p.progress * 100}%` }} />
          </div>
          <span className={s.time}>
            {fmtTime(p.currentTime)} / {fmtTime(p.duration)}
          </span>
        </div>
        {p.error && <p className={s.errorText} role="alert">{p.error}</p>}
      </div>

      <dl className={s.stats} style={{ margin: 0 }}>
        <div className={`tile ${s.stat}`}>
          <dt className={s.statLabel}>Recorded</dt>
          <dd className={s.statValue} style={{ margin: 0 }}>{fmtDate(sound.recordedAt)}</dd>
        </div>
        <div className={`tile ${s.stat}`}>
          <dt className={s.statLabel}>Time</dt>
          <dd className={s.statValue} style={{ margin: 0 }}>{fmtClock(sound.recordedAt)}</dd>
        </div>
        <div className={`tile ${s.stat}`}>
          <dt className={s.statLabel}>Plays</dt>
          <dd className={s.statValue} style={{ margin: 0 }}>{fmtNum(sound.plays)}</dd>
        </div>
      </dl>
      {sound.note && <p className={s.note}>{sound.note}</p>}
    </section>
  );
}
