import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, X } from 'lucide-react';
import { data, type LeaderboardRow, type ScorePeriod, type User } from '../data';
import { useSounds } from '../hooks/useSounds';
import { SoundMarkers } from '../map/SoundMarkers';
import { Dialog } from '../components/Dialog';
import { fmtNum, initials } from '../lib/format';
import s from './game.module.css';

const TABS: { id: ScorePeriod; label: string; reset: string }[] = [
  { id: 'week', label: 'Week', reset: 'Resets every Monday' },
  { id: 'month', label: 'Month', reset: 'Resets on the 1st' },
  { id: 'all', label: 'All Time', reset: 'Since September 2026' },
];

function Row({ r, me }: { r: LeaderboardRow; me: boolean }) {
  return (
    <li className={`${s.row} ${me ? s.me : ''}`} aria-current={me ? 'true' : undefined}>
      <span className={`${s.rank} ${r.rank === 1 ? s.first : ''}`}>{r.rank}</span>
      <span className={`${s.avatar} ${r.rank === 1 ? s.first : ''}`} aria-hidden="true">{initials(r.username)}</span>
      <span className={s.uname}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.username}</span>
        {me && <span className={s.youTag}>You</span>}
      </span>
      <span className={s.pts}>
        {fmtNum(r.points)}
        <small>pts</small>
      </span>
    </li>
  );
}

export default function Leaderboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { sounds } = useSounds();
  const [period, setPeriod] = useState<ScorePeriod>('week');
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void data.currentUser().then(setUser);
  }, []);
  useEffect(() => {
    let live = true;
    setRows(null);
    setFailed(false);
    data
      .leaderboard(period)
      .then((r) => live && setRows(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [period]);

  const close = () => navigate('/');
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/quiz'));
  const top = rows?.slice(0, 5) ?? [];
  const mine = rows?.find((r) => r.userId === user?.id);
  const tab = TABS.find((t) => t.id === period)!;

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const n = TABS[(i + d + TABS.length) % TABS.length];
    setPeriod(n.id);
    document.getElementById(`tab-${n.id}`)?.focus();
  };

  return (
    <>
      <SoundMarkers sounds={sounds} variant="dot" dimIds="all" />
      <Dialog labelledBy="lb-title" onClose={close} className={s.lb}>
        <div className={s.lbHead}>
          <button type="button" className="icon-btn" onClick={back} aria-label="Back">
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <p className="eyebrow" style={{ textAlign: 'center' }}>Sound Quiz</p>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close leaderboard">
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>
        <div>
          <h2 id="lb-title" className={s.lbTitle}>Leaderboard</h2>
          <p className={s.lbSub}>The best ears on campus</p>
        </div>

        <div className={s.tabs} role="tablist" aria-label="Time period">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              className={s.tab}
              aria-selected={period === t.id}
              aria-controls="lb-panel"
              tabIndex={period === t.id ? 0 : -1}
              onClick={() => setPeriod(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div id="lb-panel" role="tabpanel" aria-labelledby={`tab-${period}`} aria-busy={!rows}>
          {failed ? (
            <p className={s.empty}>The leaderboard couldn’t be loaded. Try again in a moment.</p>
          ) : !rows ? (
            <p className={s.empty}>Loading…</p>
          ) : rows.length === 0 ? (
            <p className={s.empty}>No scores yet this {period === 'week' ? 'week' : 'month'}. Be the first!</p>
          ) : (
            <ol className={s.rows}>
              {top.map((r) => (
                <Row key={r.userId} r={r} me={r.userId === user?.id} />
              ))}
              {mine && mine.rank > 5 && (
                <>
                  <li className={s.divider} aria-hidden="true">Your rank</li>
                  <Row r={mine} me />
                </>
              )}
            </ol>
          )}
        </div>

        <div className={s.lbFoot}>
          <span style={{ color: 'var(--text-2)' }}>{tab.reset}</span>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/quiz')}>
            Play quiz <ArrowRight size={18} strokeWidth={2} />
          </button>
        </div>
      </Dialog>
    </>
  );
}
