import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { MapProvider } from './map/MapProvider';
import { PlaceLabels } from './map/PlaceLabels';
import { stopAllAudio } from './hooks/useAudioPlayer';
import Explore from './pages/Explore';
import AddSound from './pages/add/AddSound';
import Quiz from './pages/Quiz';
import Leaderboard from './pages/Leaderboard';
import Journey from './pages/Journey';

const TITLES: Record<string, string> = {
  '/': 'Discover Northeastern Sound',
  '/add': 'Add a sound · Discover Northeastern Sound',
  '/quiz': 'Sound Quiz · Discover Northeastern Sound',
  '/leaderboard': 'Leaderboard · Discover Northeastern Sound',
  '/journey': 'Sound Journey · Discover Northeastern Sound',
};

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname] ?? TITLES['/'];
    // Only one sound plays at a time, and nothing carries over between screens.
    return () => stopAllAudio();
  }, [pathname]);

  return (
    <MapProvider>
      <PlaceLabels />
      <Routes>
        <Route path="/" element={<Explore />} />
        <Route path="/add" element={<AddSound />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/journey" element={<Journey />} />
        <Route path="*" element={<Explore />} />
      </Routes>
    </MapProvider>
  );
}
