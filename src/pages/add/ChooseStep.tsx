import { useRef, useState, type DragEvent } from 'react';
import { AlertCircle, ChevronRight, Mic, Upload, X } from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import { StepIndicator } from '../../components/MapChrome';
import { decodeBlob } from '../../audio/resolve';
import { computePeaks } from '../../audio/peaks';
import type { Draft } from './AddSound';
import s from './add.module.css';

const MAX_BYTES = 20 * 1024 * 1024;
const OK_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac'];
const OK_EXT = /\.(mp3|wav|m4a)$/i;

function durationViaElement(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => (Number.isFinite(a.duration) ? resolve(a.duration) : reject(new Error('unknown duration')));
    a.onerror = () => reject(new Error('unreadable'));
    a.src = url;
  });
}

export function ChooseStep({ onClose, onRecord, onUploaded }: { onClose: () => void; onRecord: () => void; onUploaded: (d: Draft) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!OK_TYPES.includes(file.type) && !OK_EXT.test(file.name)) {
      return setError(`“${file.name}” isn’t a supported file. Use MP3, WAV or M4A.`);
    }
    if (file.size > MAX_BYTES) {
      return setError(`That file is ${(file.size / 1048576).toFixed(1)} MB. The limit is 20 MB.`);
    }
    setBusy(true);
    const url = URL.createObjectURL(file);
    try {
      let durationSec = 0;
      let measuredDb: number | null = null;
      let peaks: number[] | null = null;
      try {
        const buf = await decodeBlob(file);
        durationSec = buf.duration;
        const ch = buf.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < ch.length; i += 4) sum += ch[i] * ch[i];
        const rms = Math.sqrt(sum / (ch.length / 4));
        measuredDb = Math.round(Math.max(30, Math.min(100, 20 * Math.log10(Math.max(rms, 1e-5)) + 100)));
        peaks = computePeaks(ch, 40);
      } catch {
        durationSec = await durationViaElement(url);
      }
      if (durationSec > 181) {
        URL.revokeObjectURL(url);
        return setError('Sounds can be up to 3 minutes long. Trim the file and try again.');
      }
      onUploaded({ blob: file, url, name: file.name.replace(/\.[^.]+$/, ''), durationSec, measuredDb, peaks, source: 'upload' });
    } catch {
      URL.revokeObjectURL(url);
      setError('We couldn’t read that audio file. It may be damaged, or in a format this browser can’t play.');
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void handle(e.dataTransfer.files[0]);
  };

  return (
    <Dialog labelledBy="add-title" onClose={onClose} className={s.dialog}>
      <div className={s.head}>
        <div>
          <p className="eyebrow">Add sound</p>
          <h2 id="add-title" className={s.title}>Add Audio</h2>
          <p className={s.lede}>Capture a moment of campus sound, then pin it where you heard it.</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>

      <button type="button" className={s.recordRow} onClick={onRecord} data-autofocus>
        <span className={s.micCircle} aria-hidden="true">
          <Mic size={26} strokeWidth={1.75} />
        </span>
        <span>
          <span className={s.rowTitle} style={{ display: 'block' }}>Record Audio</span>
          <span className={s.rowSub}>Use your microphone · up to 3 minutes</span>
        </span>
        <ChevronRight className={s.chev} size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <div className={s.or}>OR</div>

      <div>
        <p className="field-label" id="upload-label">Upload audio files</p>
        <div
          className={`${s.drop} ${over ? s.over : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          aria-labelledby="upload-label"
        >
          <span className={s.uploadIcon} aria-hidden="true">
            <Upload size={22} strokeWidth={1.75} />
          </span>
          <span className={s.dropTitle}>Drop file here</span>
          <span className={s.dropSub}>MP3, WAV or M4A · up to 20 MB</span>
          <button type="button" className="btn" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? 'Reading file…' : 'Browse'}
          </button>
          <input
            ref={input}
            type="file"
            accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4,audio/x-m4a"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void handle(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {error && (
        <div className="error-msg" role="alert">
          <AlertCircle size={18} strokeWidth={1.75} style={{ flex: 'none', marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <StepIndicator step={1} label="Choose audio" />
    </Dialog>
  );
}
