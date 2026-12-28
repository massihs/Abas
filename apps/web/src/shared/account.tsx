import { type FormEvent, useState } from 'react';
import { api } from '../lib/api.ts';
import { useAct, useTitle } from '../lib/hooks.tsx';
import { Field, Password } from '../ui/kit.tsx';
import { Mark } from '../ui/weather.tsx';

export function PasswordForm({ currentLabel = 'رمز فعلی' }: { currentLabel?: string }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const save = useAct(() => api.post('/auth/password', { current, next }), { done: 'رمز تازه ذخیره شد.', onDone: () => { setCurrent(''); setNext(''); } });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  return (
    <form className="form" onSubmit={submit}>
      <Field label={currentLabel}><Password required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
      <Field label="رمز تازه" hint="دست‌کم ۸ نویسه. دستگاه‌های دیگر از حساب خارج می‌شوند."><Password required minLength={8} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      <button className="btn primary" disabled={save.isPending}>ذخیره‌ی رمز</button>
    </form>
  );
}
export function NewPassword() {
  useTitle('انتخاب رمز');
  return <main className="auth-form" style={{ minHeight: '100dvh' }}><div className="stack lg"><div className="brand" style={{ padding: 0 }}><Mark />MINDSET</div><div><h1>رمز خودتان را بسازید</h1><p className="muted">رمز موقت فقط برای ورود اول است.</p></div><PasswordForm currentLabel="رمز موقت" /></div></main>;
}
export function Appearance() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'auto');
  const pick = (t: string) => {
    setTheme(t);
    if (t === 'auto') { delete document.documentElement.dataset.theme; localStorage.removeItem('mindset-theme'); } else { document.documentElement.dataset.theme = t; localStorage.setItem('mindset-theme', t); }
  };
  return <div className="segmented" role="group" aria-label="ظاهر">{[['auto', 'هماهنگ با دستگاه'], ['light', 'روشن'], ['dark', 'تیره']].map(([k, l]) => <button key={k} aria-pressed={theme === k} onClick={() => pick(k!)}>{l}</button>)}</div>;
}
export function LogoutOthers() {
  const act = useAct(() => api.post('/auth/logout-others'), { done: 'از دستگاه‌های دیگر خارج شدید.' });
  return <button className="btn" disabled={act.isPending} onClick={() => act.mutate()}>خروج از دستگاه‌های دیگر</button>;
}
