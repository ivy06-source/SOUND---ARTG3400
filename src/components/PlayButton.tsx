import { Loader2, Pause, Play } from 'lucide-react';

interface Props {
  playing: boolean;
  loading?: boolean;
  onClick: () => void;
  size?: 'sm' | 'md' | 'lg';
  label: string;
}

export function PlayButton({ playing, loading, onClick, size = 'md', label }: Props) {
  const px = size === 'sm' ? 16 : size === 'lg' ? 26 : 22;
  return (
    <button
      type="button"
      className={`play-btn ${size === 'md' ? '' : size}`}
      onClick={onClick}
      aria-label={`${playing ? 'Pause' : 'Play'} ${label}`}
      aria-pressed={playing}
    >
      {loading ? (
        <Loader2 size={px} className="spin" strokeWidth={2} />
      ) : playing ? (
        <Pause size={px} fill="currentColor" strokeWidth={0} />
      ) : (
        <Play size={px} fill="currentColor" strokeWidth={0} style={{ marginLeft: 3 }} />
      )}
    </button>
  );
}
