import { fmtAgo, fmtPhone, type PatientPrefs } from '@mindset/shared';
import { type FormEvent, useState } from 'react';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle, useUser } from '../lib/hooks.tsx';
import { FocusPicker } from '../public/auth.tsx';
import { Appearance, LogoutOthers, PasswordForm } from '../shared/account.tsx';
import { Hero } from '../ui/hero.tsx';
import { Field, Load, Name, NumberInput, Switch, TimeSelect } from '../ui/kit.tsx';

interface Access { therapistId: string; name: string; title: string; granted: boolean; lastSeen: string | null }
export function PatientSettings() {
  useTitle('تنظیمات');
  const me = useUser();
  const [name, setName] = useState(me.name);
  const [p, setP] = useState<PatientPrefs>(me.patient!);
  const set = (x: Partial<PatientPrefs>) => setP({ ...p, ...x });
  const access = useApi<Access[]>('/patient/access');
  const save = useAct(async () => { if (name.trim() !== me.name) await api.patch('/me', { name }); await api.patch('/patient/prefs', p); }, { done: 'تغییرها ذخیره شد.' });
  const grant = useAct((a: { id: string; granted: boolean }) => api.put(`/patient/access/${a.id}`, { granted: a.granted }), { done: 'دسترسی به‌روز شد.' });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  return (
    <div className="page">
      <Hero size="slim" view={{ hour: 'mist', fx: ['clouds', 'kiosk'], seed: 23 }} title="تنظیمات" />
      <div className="cols">
        <form className="card form" onSubmit={submit}>
          <h2>مشخصات من</h2>
          <div className="two"><Field label="نام و نام خانوادگی"><input className="input" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field><Field label="سال تولد"><NumberInput max={1400} value={p.birthYear} onChange={(birthYear) => set({ birthYear })} /></Field></div>
          <p className="small muted">شماره‌ی ورود: {fmtPhone(me.phone)}</p>
          <div className="stack sm"><b>موضوع‌های مهم برای من</b><FocusPicker value={p.focus} onChange={(focus) => set({ focus })} /></div>
          <h2>یادآوری‌ها</h2>
          <Switch label="ثبت حال روزانه" checked={p.moodReminder} onChange={(moodReminder) => set({ moodReminder })} />{p.moodReminder && <TimeSelect label="ساعت یادآوری ثبت حال" value={p.moodReminderMin} onChange={(moodReminderMin) => set({ moodReminderMin })} />}
          <Switch label="تمرین‌های انجام‌نشده" checked={p.taskReminder} onChange={(taskReminder) => set({ taskReminder })} />{p.taskReminder && <TimeSelect label="ساعت یادآوری تمرین‌ها" value={p.taskReminderMin} onChange={(taskReminderMin) => set({ taskReminderMin })} />}
          <Switch label="جلسه‌ها" hint="یک روز و یک ساعت پیش از هر جلسه" checked={p.appointmentReminder} onChange={(appointmentReminder) => set({ appointmentReminder })} />
          <button className="btn primary" disabled={save.isPending}>ذخیره‌ی تغییرها</button>
        </form>
        <div className="stack lg">
          <section className="card stack"><h2>چه کسی پرونده‌ام را می‌بیند؟</h2><p className="small muted">با دسترسی، درمانگر ثبت حال، تمرین‌ها، هدف‌ها و نوشته‌های هم‌رسانی‌شده را می‌بیند. نوشته‌های خصوصی هرگز نمایش داده نمی‌شوند.</p>
            <Load q={access}>{(list) => <>{list.map((a) => <Switch key={a.therapistId} label={<Name>{a.name}</Name>} hint={a.lastSeen ? `آخرین بازدید: ${fmtAgo(a.lastSeen)}` : a.title} checked={a.granted} onChange={(granted) => grant.mutate({ id: a.therapistId, granted })} />)}</>}</Load></section>
          <section className="card stack"><h2>ظاهر</h2><div style={{ overflowX: 'auto' }}><Appearance /></div></section>
          <section className="card stack"><h2>امنیت</h2><PasswordForm /><LogoutOthers /></section>
        </div>
      </div>
    </div>
  );
}
