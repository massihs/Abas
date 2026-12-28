import { ATTENTION_LABELS, dayOf, fa, fmtPercent, fmtPhone, fmtRelativeDay, type PatientRow } from '@mindset/shared';
import { Search, UserPlus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { FocusPicker } from '../public/auth.tsx';
import { MoodStrip } from '../ui/art.tsx';
import { Hero } from '../ui/hero.tsx';
import { Avatar, cx, Empty, Field, Load, Modal, NumberInput } from '../ui/kit.tsx';
import { Weather } from '../ui/weather.tsx';

export function Patients() {
  useTitle('مراجعان');
  const q = useApi<PatientRow[]>('/therapist/patients');
  const [search, setSearch] = useState('');
  const [only, setOnly] = useState(false);
  const [adding, setAdding] = useState(false);
  const go = useNavigate();
  return (
    <div className="page">
      <Hero size="slim" view={{ hour: 'spring', fx: ['blossom', 'kiosk'], seed: 25 }} title="مراجعان" text="فقط کسانی که به شما دسترسی داده‌اند."><button className="btn gold" onClick={() => setAdding(true)}><UserPlus size={18} />افزودن مراجع</button></Hero>
      <div className="row wrap"><label className="row input" style={{ maxWidth: 360, background: 'var(--surface)' }}><Search size={18} className="faint" /><span className="sr">جست‌وجوی نام</span><input style={{ border: 0, background: 'none', outline: 0, width: '100%' }} placeholder="جست‌وجوی نام یا موضوع" value={search} onChange={(e) => setSearch(e.target.value)} /></label><button className={cx('chip', only && 'on')} aria-pressed={only} onClick={() => setOnly(!only)}>نیازمند توجه</button></div>
      <Load q={q}>{(all) => {
        const list = all.filter((p) => (!only || p.attention.length) && (!search || `${p.name} ${p.focus.join(' ')}`.includes(search.trim())));
        if (!list.length) return <Empty title={all.length ? 'کسی با این مشخصات پیدا نشد' : 'هنوز مراجعی ندارید'} text={all.length ? undefined : 'مراجعان می‌توانند خودشان شما را انتخاب کنند، یا از همین‌جا اضافه‌شان کنید.'} />;
        return <section className="card scroll-x" style={{ paddingBlock: 8 }}><table style={{ minWidth: 760 }}><thead><tr><th>مراجع</th><th>آخرین حال</th><th>روند دو هفته</th><th>انجام تمرین</th><th>جلسه‌ی بعد</th><th>وضعیت</th></tr></thead>
          <tbody>{list.map((p) => <tr key={p.id} className="link" onClick={() => void go(`/patients/${p.id}`)}>
            <td><a className="row" href={`${import.meta.env.BASE_URL}patients/${p.id}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); void go(`/patients/${p.id}`); }}><Avatar name={p.name} /><span><b>{p.name}</b><span className="small faint" style={{ display: 'block' }}>{p.focus.join('، ')}</span></span></a></td>
            <td>{p.lastMood ? <span className="row" style={{ gap: 6 }}><Weather level={p.lastMood.mood} size={28} /><span className="small">{fmtRelativeDay(p.lastMood.day)}</span></span> : <span className="faint">–</span>}</td>
            <td><MoodStrip values={p.moodTrend} /></td><td>{p.adherence === null ? <span className="faint">–</span> : fmtPercent(p.adherence)}</td>
            <td className="small">{p.nextAppointment ? fmtRelativeDay(dayOf(p.nextAppointment)) : <span className="faint">ندارد</span>}</td>
            <td><div className="chips" style={{ gap: 4 }}>{p.attention.map((r) => <span key={r} className={`chip ${r === 'low_mood' || r === 'high_anxiety' ? 'rose' : 'saffron'}`}>{ATTENTION_LABELS[r]}</span>)}</div></td></tr>)}</tbody></table></section>;
      }}</Load>
      {adding && <AddPatient onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Shown once: the server keeps only a hash. */
export const TemporaryPassword = ({ password, phone }: { password: string; phone?: string }) => (
  <div className="stack"><p>این رمز موقت را به‌صورت حضوری یا تلفنی به او بدهید. پس از بستن این پنجره دیگر نمایش داده نمی‌شود.</p>{phone && <p className="muted">شماره‌ی ورود: {fmtPhone(phone)}</p>}<div className="card" style={{ textAlign: 'center', font: '850 34px var(--body)', background: 'var(--surface-2)', letterSpacing: '.08em', userSelect: 'all' }}>{fa(password)}</div></div>
);
function AddPatient({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ name: '', phone: '', birthYear: null as number | null, focus: [] as string[] });
  const [password, setPassword] = useState<string | null>(null);
  const add = useAct(() => api.post<{ password: string }>('/therapist/patients', f), { onDone: (r) => setPassword(r.password) });
  const submit = (e: FormEvent) => { e.preventDefault(); add.mutate(); };
  return (
    <Modal title={password ? 'حساب ساخته شد' : 'افزودن مراجع'} onClose={onClose}>
      {password ? <TemporaryPassword password={password} /> : (
        <form className="form" onSubmit={submit}><Field label="نام و نام خانوادگی"><input className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="two"><Field label="شماره‌ی موبایل"><input className="input" required inputMode="tel" dir="ltr" style={{ textAlign: 'right' }} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field><Field label="سال تولد (اختیاری)"><NumberInput max={1400} value={f.birthYear} onChange={(birthYear) => setF({ ...f, birthYear })} /></Field></div>
          <div className="stack sm"><b>موضوع‌ها</b><FocusPicker value={f.focus} onChange={(focus) => setF({ ...f, focus })} /></div><button className="btn primary" disabled={add.isPending}>ساخت حساب</button></form>
      )}
    </Modal>
  );
}
