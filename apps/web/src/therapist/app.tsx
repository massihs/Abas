import { CalendarDays, FileText, Headphones, LayoutDashboard, Layers, Users } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router';
import { PodcastPage, Podcasts } from '../shared/podcasts.tsx';
import { Shell } from '../shared/shell.tsx';
import { Overview } from './overview.tsx';
import { PatientPage } from './patient.tsx';
import { Patients } from './patients.tsx';
import { Programs } from './programs.tsx';
import { Reports } from './reports.tsx';
import { Schedule } from './schedule.tsx';
import { TherapistSettings } from './settings.tsx';

const NAV = [
  { to: '/', label: 'نمای کلی', icon: LayoutDashboard }, { to: '/patients', label: 'مراجعان', icon: Users }, { to: '/appointments', label: 'نوبت‌ها', icon: CalendarDays },
  { to: '/programs', label: 'برنامه‌ها', icon: Layers }, { to: '/reports', label: 'گزارش‌ها', icon: FileText },
  { to: '/podcasts', label: 'پادکست', icon: Headphones },
];
export default function TherapistApp() {
  return (
    <Shell items={NAV} pro>
      <Routes>
        <Route path="/" element={<Overview />} /><Route path="/patients" element={<Patients />} /><Route path="/patients/:id" element={<PatientPage />} />
        <Route path="/appointments" element={<Schedule />} /><Route path="/programs" element={<Programs />} /><Route path="/reports" element={<Reports />} />
        <Route path="/podcasts" element={<Podcasts />} /><Route path="/podcasts/:id" element={<PodcastPage />} /><Route path="/settings" element={<TherapistSettings />} /><Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
