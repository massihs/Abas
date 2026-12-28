import { Component, lazy, type ReactNode, Suspense } from 'react';
import { MeProvider, useMe } from './lib/hooks.tsx';
import { Auth } from './public/auth.tsx';
import { NewPassword } from './shared/account.tsx';
import { Load } from './ui/kit.tsx';

// Each role downloads only its own side of the app.
const PatientApp = lazy(() => import('./patient/app.tsx'));
const TherapistApp = lazy(() => import('./therapist/app.tsx'));

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="empty" style={{ minHeight: '100dvh', alignContent: 'center' }}><h1>چیزی سر جایش نیست</h1><p>صفحه را دوباره باز کنید. نوشته‌های ثبت‌شده‌ی شما محفوظ است.</p><button className="btn primary" onClick={() => location.assign('/')}>بازگشت به خانه</button></div>;
  }
}

export function App() {
  const me = useMe();
  return (
    <Boundary>
      <Load q={me}>{(user) => {
        if (!user) return <Auth />;
        return (
          <MeProvider value={user}>
            {user.mustChangePassword ? <NewPassword /> : <Suspense fallback={<div className="spinner" />}>{user.role === 'patient' ? <PatientApp /> : <TherapistApp />}</Suspense>}
          </MeProvider>
        );
      }}</Load>
    </Boundary>
  );
}
