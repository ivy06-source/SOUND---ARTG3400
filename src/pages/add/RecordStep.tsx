import { AlertCircle, ArrowRight, ChevronLeft, Mic, Pause, Play, RotateCcw, Square, X } from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import { StepIndicator } from '../../components/MapChrome';
import { Waveform } from '../../components/Waveform';
import type { useRecorder } from '../../hooks/useRecorder';
import type { SoundLevel } from '../../data';
import { fmtTime } from '../../lib/format';
import s from './add.module.css';

const BARS = 56;

interface Props {
  recorder: ReturnType<typeof useRecorder>;
  name: string;
  level: SoundLevel;
  onLevel: (l: SoundLevel) => void;
  onBack: () => void;
  onClose: () => void;
  onRerecord: () => void;
  onNext: () => void;
}

const STATUS: Record<string, { text: string; color: string }> = {
  recording: { text: 'REC', color: 'var(--coral)' },
  paused: { text: 'PAUSED', color: 'var(--yellow)' },
  stopped: { text: 'SAVED', color: 'var(--lime)' },
  requesting: { text: 'WAITING FOR MIC', color: 'var(--text-2)' },
};

export function LevelSelect({ level, onLevel, id }: { level: SoundLevel; onLevel: (l: SoundLevel) => void; id: string }) {
  return (
    <div className={s.levelField}>
      <label htmlFor={id}>Sound level</label>
      <select id={id} className={s.select} value={level} onChange={(e) => onLevel(e.target.value as SoundLevel)}>
        <option value="quiet">Quiet</option>
        <option value="normal">Normal</option>
        <option value="loud">Loud</option>
      </select>
    </div>
  );
}

export function RecordStep({ recorder: r, name, level, onLevel, onBack, onClose, onRerecord, onNext }: Props) {
  const live = r.status === 'recording' || r.status === 'paused';
  const failed = r.status === 'denied' || r.status === 'error' || r.status === 'unsupported';
  const st = STATUS[r.status];
  const peaks =
    r.status === 'stopped' && r.result
      ? r.result.peaks.slice(0, BARS)
      : [...Array(Math.max(0, BARS - r.levels.length)).fill(0.06), ...r.levels.slice(-BARS)];
  const lvl = live ? (r.levels[r.levels.length - 1] ?? 0) : 0;

  return (
    <Dialog labelledBy="rec-title" onClose={onClose} className={s.dialog}>
      <div className={s.recHead}>
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back to choose audio">
          <ChevronLeft size={20} strokeWidth={1.75} />
        </button>
        <h2 id="rec-title" className={s.recHeadTitle}>Record Audio</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>

      <div className={`${s.micStage} ${r.status === 'recording' ? s.live : ''}`}>
        <span className={s.micRing} />
        <span className={`${s.micRing} ${s.r2}`} />
        <span className={`${s.micRing} ${s.r3}`} />
        <button
          type="button"
          className={s.micBig}
          style={{ ['--lvl' as string]: lvl }}
          onClick={r.status === 'idle' || failed ? onRerecord : undefined}
          aria-label={r.status === 'idle' || failed ? 'Start recording' : 'Microphone'}
          tabIndex={r.status === 'idle' || failed ? 0 : -1}
        >
          <Mic size={40} strokeWidth={1.75} />
        </button>
      </div>

      <div aria-live="polite">
        {st && (
          <p className={s.recStatus} style={{ color: st.color }}>
            <span className={s.recDot} aria-hidden="true" /> {st.text}
          </p>
        )}
        <h3 className={s.recName} style={{ marginTop: 8 }}>{name}</h3>
      </div>
      <div>
        <div className={s.timer} role="timer" aria-label={`Elapsed ${fmtTime(r.elapsed)}`}>{fmtTime(r.elapsed)}</div>
        <p className={s.timerSub}>of {fmtTime(r.maxSec)} max{live && r.db != null ? ` · ~${r.db} dB` : ''}</p>
      </div>

      {failed ? (
        <div className="error-msg" role="alert">
          <AlertCircle size={18} strokeWidth={1.75} style={{ flex: 'none', marginTop: 1 }} />
          <span>
            {r.error}{' '}
            <button type="button" className={s.linkBtn} onClick={onRerecord}>Try again</button>
            {' · '}
            <button type="button" className={s.linkBtn} onClick={onBack}>Upload a file</button>
          </span>
        </div>
      ) : (
        <Waveform peaks={peaks} height={110} gap={4} playheadEnd={r.status === 'recording'} allLit />
      )}

      <div className={s.recControls}>
        <button
          type="button"
          className={`icon-btn ${s.roundBtn}`}
          onClick={r.status === 'paused' ? r.resume : r.pause}
          disabled={!live}
          aria-label={r.status === 'paused' ? 'Resume recording' : 'Pause recording'}
        >
          {r.status === 'paused' ? <Play size={22} fill="currentColor" strokeWidth={0} /> : <Pause size={22} fill="currentColor" strokeWidth={0} />}
        </button>
        {r.status === 'stopped' ? (
          <button type="button" className={`btn ${s.stopBtn}`} onClick={onRerecord} style={{ borderRadius: 999 }}>
            <RotateCcw size={18} strokeWidth={2} /> Re-record
          </button>
        ) : (
          <button type="button" className={`btn btn-danger ${s.stopBtn}`} onClick={r.stop} disabled={!live}>
            <Square size={16} fill="currentColor" strokeWidth={0} /> Stop
          </button>
        )}
      </div>

      <div className={s.footer}>
        <LevelSelect id="rec-level" level={level} onLevel={onLevel} />
        <button type="button" className={`btn ${r.status === 'stopped' ? 'btn-primary' : ''}`} onClick={onNext} disabled={r.status !== 'stopped'}>
          Next <ArrowRight size={18} strokeWidth={2} />
        </button>
      </div>

      <StepIndicator step={2} label="Record" />
    </Dialog>
  );
}
