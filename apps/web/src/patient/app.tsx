import { CalendarDays, ChartLine, Leaf, Headphones, House, ListChecks, Music2, NotebookPen, Puzzle } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router';
import { PlayerProvider, usePlayer } from '../lib/player.tsx';
import { PodcastPage, Podcasts } from '../shared/podcasts.tsx';
import { Shell } from '../shared/shell.tsx';
import { Appointments } from './appointments.tsx';
import { ExercisePage, Exercises } from './exercises.tsx';
import { GamePage, Games } from './games.tsx';
import { Journal } from './journal.tsx';
import { MoodPage } from './mood.tsx';
import { MiniPlayer, Music } from './music.tsx';
import { Progress } from './progress.tsx';
import { PatientSettings } from './settings.tsx';
import { Tasks } from './tasks.tsx';
import { Today } from './today.tsx';

const NAV = [
  { to: '/', label: 'امروز', icon: House }, { to: '/tasks', label: 'برنامه', icon: ListChecks }, { to: '/exercises', label: 'تمرین‌ها', icon: Leaf }, { to: '/appointments', label: 'نوبت‌ها', icon: CalendarDays },
  { to: '/progress', label: 'مسیر من', icon: ChartLine }, { to: '/journal', label: 'دفترچه', icon: NotebookPen }, { to: '/games', label: 'بازی‌های ذهنی', icon: Puzzle }, { to: '/music', label: 'موسیقی و صدا', icon: Music2 },
  { to: '/podcasts', label: 'پادکست', icon: Headphones },
];
/** Starting an episode stops any music that is playing. */
function Episode() {
  const player = usePlayer();
  return <PodcastPage onPlay={player.close} />;
}
export default function PatientApp() {
  return (
    <PlayerProvider>
      <Shell items={NAV}>
        <Routes>
          <Route path="/" element={<Today />} /><Route path="/mood" element={<MoodPage />} /><Route path="/tasks" element={<Tasks />} />
          <Route path="/exercises" element={<Exercises />} /><Route path="/exercises/:id" element={<ExercisePage />} />
          <Route path="/games" element={<Games />} /><Route path="/games/:id" element={<GamePage />} />
          <Route path="/journal" element={<Journal />} /><Route path="/music" element={<Music />} /><Route path="/podcasts" element={<Podcasts />} /><Route path="/podcasts/:id" element={<Episode />} /><Route path="/progress" element={<Progress />} />
          <Route path="/appointments" element={<Appointments />} /><Route path="/settings" element={<PatientSettings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <MiniPlayer />
      </Shell>
    </PlayerProvider>
  );
}
