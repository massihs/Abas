import { fa, fmtPhone, type TherapistProfile } from '@mindset/shared';
import { UserPlus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle, useUser } from '../lib/hooks.tsx';
import { Appearance, LogoutOthers, PasswordForm } from '../shared/account.tsx';
import { Hero } from '../ui/hero.tsx';
import { Avatar, Confirm, Field, Load, Modal, Name, NumberInput, Switch } from '../ui/kit.tsx';
import { TemporaryPassword } from './patients.tsx';

export function TherapistSettings() {
  useTitle('تنظیمات');
  const me = useUser();
  const [name, setName] = useState(me.name);
  const [t, setT] = useState<TherapistProfile>(me.therapist!);
  const [tags, setTags] = useState(t.specialties.join('، '));
  const set = (x: Partial<TherapistProfile>) => setT({ ...t, ...x });
  const save = useAct(async () => {
    if (name.trim() !== me.name) await api.patch('/me', { name });
    await api.patch('/therapist/profile', { title: t.title, bio: t.bio, years: t.years, sessionMinutes: t.sessionMinutes, accepting: t.accepting, roomUrl: t.roomUrl?.trim() || null, specialties: tags.split(/[،,]/).map((s) => s.trim()).filter(Boolean) });
  }, { done: 'تغییرها ذخیره شد.' });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  return (
    <div className="page"><Hero size="slim" view={{ hour: 'mist', fx: ['clouds', 'kiosk'], seed: 23 }} title="تنظیمات" />
      <div className="cols">
        <form className="card form" onSubmit={submit}><h2>نمایه‌ی درمانگر</h2><p className="small muted">مراجعان این اطلاعات را هنگام انتخاب درمانگر می‌بینند.</p>
          <div className="two"><Field label="نام"><input className="input" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field><Field label="عنوان"><input className="input" maxLength={80} value={t.title} onChange={(e) => set({ title: e.target.value })} /></Field></div>
          <Field label="معرفی"><textarea className="input" maxLength={1000} value={t.bio} onChange={(e) => set({ bio: e.target.value })} /></Field><Field label="زمینه‌های کاری" hint="با ویرگول جدا کنید."><input className="input" value={tags} onChange={(e) => setTags(e.target.value)} /></Field>
          <div className="two"><Field label="سال‌های تجربه" hint="صفر یعنی نمایش داده نشود."><NumberInput max={70} value={t.years} onChange={(years) => set({ years: years ?? 0 })} /></Field><Field label="مدت جلسه (دقیقه)"><select className="input" value={t.sessionMinutes} onChange={(e) => set({ sessionMinutes: Number(e.target.value) })}>{[30, 45, 50, 60, 75, 90].map((n) => <option key={n} value={n}>{fa(n)}</option>)}</select></Field></div>
          <Field label="نشانی اتاق جلسه‌ی آنلاین" hint="مراجع این نشانی را در نوبت‌های آنلاین پیش رو می‌بیند."><input className="input" type="url" dir="ltr" value={t.roomUrl ?? ''} onChange={(e) => set({ roomUrl: e.target.value })} /></Field>
          <Switch label="پذیرش نوبت و مراجع تازه" checked={t.accepting} onChange={(accepting) => set({ accepting })} /><button className="btn primary" disabled={save.isPending}>ذخیره‌ی تغییرها</button></form>
        <div className="stack lg">{t.isLead && <Team />}<section className="card stack"><h2>ظاهر</h2><div style={{ overflowX: 'auto' }}><Appearance /></div></section><section className="card stack"><h2>امنیت</h2><PasswordForm /><LogoutOthers /></section></div>
      </div>
    </div>
  );
}
interface Member { id: string; name: string; phone: string; active: boolean; title: string; isLead: boolean; patients: number }
function Team() {
  const q = useApi<Member[]>('/therapist/team');
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', title: '' });
  const [password, setPassword] = useState<string | null>(null);
  const [resetting, setResetting] = useState<Member | null>(null);
  const add = useAct(() => api.post<{ password: string }>('/therapist/team', f), { onDone: (r) => { setPassword(r.password); setAdding(false); setF({ name: '', phone: '', title: '' }); } });
  const active = useAct((m: Member) => api.patch(`/therapist/team/${m.id}`, { active: !m.active }), { done: 'دسترسی درمانگر به‌روز شد.' });
  const reset = useAct((id: string) => api.post<{ password: string }>(`/therapist/team/${id}/reset-password`), { onDone: (r) => { setResetting(null); setPassword(r.password); } });
  return (
    <section className="card"><header><h2>درمانگران مجاز</h2><button className="btn sm" onClick={() => setAdding(true)}><UserPlus size={16} />افزودن</button></header><p className="small muted">هر درمانگر فقط پرونده‌ی مراجعان خودش را می‌بیند؛ شما هم به پرونده‌های آن‌ها دسترسی ندارید.</p>
      <Load q={q}>{(list) => <>{list.map((m) => <div key={m.id} className="appt"><Avatar name={m.name} /><div className="grow"><b><Name>{m.name}</Name></b><div className="small faint">{fmtPhone(m.phone)}، {fa(m.patients)} مراجع</div>{!m.isLead && <button className="btn quiet sm" style={{ paddingInline: 0 }} onClick={() => setResetting(m)}>بازنشانی رمز</button>}</div>{m.isLead ? <span className="chip teal">ارشد</span> : <Switch label={<span className="sr">فعال بودن {m.name}</span>} checked={m.active} onChange={() => active.mutate(m)} />}</div>)}</>}</Load>
      {adding && <Modal title="افزودن درمانگر" onClose={() => setAdding(false)}><form className="form" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}><Field label="نام"><input className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="شماره‌ی موبایل"><input className="input" required inputMode="tel" dir="ltr" style={{ textAlign: 'right' }} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field><Field label="عنوان"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثلاً روان‌شناس بالینی" /></Field><button className="btn primary" disabled={add.isPending}>ساخت حساب درمانگر</button></form></Modal>}
      {password && <Modal title="رمز موقت" onClose={() => setPassword(null)}><TemporaryPassword password={password} /></Modal>}
      {resetting && <Confirm title="بازنشانی رمز" text={`رمز فعلی ${resetting.name} از کار می‌افتد.`} action="ساخت رمز موقت" busy={reset.isPending} onConfirm={() => reset.mutate(resetting.id)} onClose={() => setResetting(null)} />}
    </section>
  );
}
