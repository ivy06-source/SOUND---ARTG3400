import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useSounds } from '../../hooks/useSounds';
import { useRecorder } from '../../hooks/useRecorder';
import { SoundMarkers } from '../../map/SoundMarkers';
import { BrandBar, StatusPill } from '../../components/TopBar';
import type { SoundLevel } from '../../data';
import { ChooseStep } from './ChooseStep';
import { RecordStep } from './RecordStep';
import { PinStep } from './PinStep';

export interface Draft {
  blob: Blob;
  url: string;
  name: string;
  durationSec: number;
  measuredDb: number | null;
  peaks: number[] | null;
  source: 'record' | 'upload';
}

function nextRecordingName() {
  const n = Number(localStorage.getItem('dns.recCount') ?? '0') + 1;
  localStorage.setItem('dns.recCount', String(n));
  return `Recording ${String(n).padStart(3, '0')}`;
}

export default function AddSound() {
  const navigate = useNavigate();
  const { sounds } = useSounds();
  const recorder = useRecorder();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [level, setLevel] = useState<SoundLevel>('normal');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [recName, setRecName] = useState('Recording 001');

  const close = () => navigate('/');

  const startRecording = () => {
    setRecName(nextRecordingName());
    setStep(2);
    void recorder.start();
  };

  const pill =
    step === 1 ? 'Adding a new sound' : step === 2 ? 'Recording a new sound' : 'Tap the map where you heard it';

  return (
    <>
      <SoundMarkers sounds={sounds} variant="dot" />
      <BrandBar />
      <StatusPill icon={<MapPin size={20} strokeWidth={1.75} />}>{pill}</StatusPill>

      {step === 1 && (
        <ChooseStep
          onClose={close}
          onRecord={startRecording}
          onUploaded={(d) => {
            if (draft?.source === 'upload') URL.revokeObjectURL(draft.url);
            setDraft(d);
            setStep(3);
          }}
        />
      )}
      {step === 2 && (
        <RecordStep
          recorder={recorder}
          name={recName}
          level={level}
          onLevel={setLevel}
          onBack={() => {
            recorder.reset();
            setStep(1);
          }}
          onClose={close}
          onRerecord={startRecording}
          onNext={() => {
            const r = recorder.result!;
            setDraft({ blob: r.blob, url: r.url, name: recName, durationSec: r.durationSec, measuredDb: r.avgDb, peaks: r.peaks, source: 'record' });
            setStep(3);
          }}
        />
      )}
      {step === 3 && draft && (
        <PinStep
          draft={draft}
          level={level}
          onLevel={setLevel}
          onBack={() => setStep(draft.source === 'record' ? 2 : 1)}
          onClose={close}
          onPosted={(id) => navigate(`/?sound=${id}`)}
        />
      )}
    </>
  );
}
