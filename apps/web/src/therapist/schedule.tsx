import { addDays, type Appointment, type Day, dayOf, dayRange, fa, fmtDate, fmtDayMonth, fmtMinutes, fmtTime, fmtWeekdayDate, instant, minutesOf, type PatientRow, startOfWeek, today, toJalali, WEEKDAYS, weekdayOf } from '@mindset/shared';
import { CalendarPlus, ChevronLeft, ChevronRight, MapPin, Plus, Trash2, Video, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { Hero } from '../ui/hero.tsx';
import { Avatar, cx, DateInput, Field, Load, Modal, Segmented, Tabs, TimeSelect } from '../ui/kit.tsx';

export const STATUS = { scheduled: 'پیش رو', completed: 'برگزار شد', cancelled: 'لغو شد', no_show: 'غیبت' } as const;

export function Schedule() {
  useTitle('نوبت‌ها');
  const [tab, setTab] = useState<'week' | 'hours'>('week');
  const [start, setStart] = useState(startOfWeek(today()));
  const [open, setOpen] = useState<Appointment | null>(null);
  const [adding, setAdding] = useState(false);
  const q = useApi<Appointment[]>(`/therapist/appointments?from=${start}&to=${addDays(start, 6)}`);
  return (
    <div className="page">
      <Hero size="slim" view={{ hour: 'sun', fx: ['kiosk', 'pool', 'clouds'], seed: 19 }} title="نوبت‌ها"><button className="btn gold" onClick={() => setAdding(true)}><CalendarPlus size={18} />نوبت تازه</button></Hero>
      <Tabs value={tab} onChange={setTab} items={{ week: 'تقویم هفته', hours: 'ساعت‌های کاری' }} />
      {tab === 'hours' ? <Hours /> : (
        <>
          <div className="row"><button className="icon-btn" aria-label="هفته‌ی قبل" onClick={() => setStart(addDays(start, -7))}><ChevronRight size={20} /></button><h2>{fmtDayMonth(start)} تا {fmtDate(addDays(start, 6))}</h2><button className="icon-btn" aria-label="هفته‌ی بعد" onClick={() => setStart(addDays(start, 7))}><ChevronLeft size={20} /></button>{start !== startOfWeek(today()) && <button className="btn sm" onClick={() => setStart(startOfWeek(today()))}>این هفته</button>}</div>
          <Load q={q}>{(list) => <div className="scroll-x"><div className="week">{dayRange(start, addDays(start, 6)).map((d) => <section key={d} className={cx('week-day', d === today() && 'now')}><header>{WEEKDAYS[weekdayOf(d)]}<b>{fa(toJalali(d).d)}</b></header>{list.filter((a) => dayOf(a.startsAt) === d).map((a) => <button key={a.id} className="event" data-s={a.status} onClick={() => setOpen(a)}><b>{a.patientName}</b><br />{fmtTime(a.startsAt)}، {a.status === 'scheduled' ? (a.mode === 'online' ? 'آنلاین' : 'حضوری') : STATUS[a.status]}</button>)}</section>)}</div></div>}</Load>
        </>
      )}
      {open && <AppointmentDialog a={open} onClose={() => setOpen(null)} />}
      {adding && <NewAppointment onClose={() => setAdding(false)} />}
    </div>
  );
}

function When({ day, minute, onDay, onMinute }: { day: Day; minute: number; onDay: (d: Day) => void; onMinute: (m: number) => void }) {
  return <div className="two"><DateInput label="تاریخ" value={day} min={today()} onChange={onDay} /><Field label="ساعت"><TimeSelect label="ساعت" step={10} to={1430} value={minute} onChange={onMinute} /></Field></div>;
}
export function NewAppointment({ patientId, onClose }: { patientId?: string; onClose: () => void }) {
  const patients = useApi<PatientRow[]>('/therapist/patients');
  const [who, setWho] = useState(patientId ?? '');
  const [day, setDay] = useState(addDays(today(), 1));
  const [minute, setMinute] = useState(600);
  const [mode, setMode] = useState<'online' | 'in_person'>('in_person');
  const save = useAct(() => api.post('/therapist/appointments', { patientId: who, startsAt: instant(day, minute).toISOString(), mode }), { done: 'نوبت ثبت و به مراجع اعلام شد.', onDone: onClose });
  return (
    <Modal title="نوبت تازه" onClose={onClose}><form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Field label="مراجع"><select className="input" required value={who} disabled={!!patientId} onChange={(e) => setWho(e.target.value)}><option value="">انتخاب کنید</option>{patients.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
      <When day={day} minute={minute} onDay={setDay} onMinute={setMinute} /><div><Segmented label="نوع جلسه" value={mode} onChange={setMode} items={[['in_person', 'حضوری'], ['online', 'آنلاین']]} /></div>
      <button className="btn primary" disabled={!who || save.isPending}>ثبت نوبت</button></form></Modal>
  );
}
export function AppointmentDialog({ a, onClose }: { a: Appointment; onClose: () => void }) {
  const [moving, setMoving] = useState(false);
  const [day, setDay] = useState(dayOf(a.startsAt) < today() ? today() : dayOf(a.startsAt));
  const [minute, setMinute] = useState(minutesOf(a.startsAt));
  const [summary, setSummary] = useState(a.summary);
  const began = new Date(a.startsAt) <= new Date();
  const status = useAct((b: { status: string; summary?: string }) => api.post(`/therapist/appointments/${a.id}/status`, b), { done: 'نوبت به‌روز شد.', onDone: onClose });
  const move = useAct(() => api.post(`/therapist/appointments/${a.id}/reschedule`, { startsAt: instant(day, minute).toISOString() }), { done: 'زمان تازه به مراجع اعلام شد.', onDone: onClose });
  return (
    <Modal title="جزئیات نوبت" onClose={onClose}>
      <div className="stack lg">
        <div className="row"><Avatar name={a.patientName} size={52} /><div className="grow"><h3>{a.patientName}</h3><span className="muted">{fmtWeekdayDate(dayOf(a.startsAt))}، {fmtTime(a.startsAt)} تا {fmtTime(a.endsAt)}</span></div><span className="chip">{a.mode === 'online' ? <Video size={14} /> : <MapPin size={14} />}{a.mode === 'online' ? 'آنلاین' : 'حضوری'}</span></div>
        {a.topic && <p className="notice" style={{ display: 'block' }}><b>موضوع مراجع: </b>{a.topic}</p>}
        <div className="row wrap">{a.roomUrl && <a className="btn primary" href={a.roomUrl} target="_blank" rel="noreferrer">ورود به جلسه</a>}{a.hasAccess ? <Link className="btn" to={`/patients/${a.patientId}`}>پرونده</Link> : <span className="small muted">این مراجع دسترسی پرونده نداده است.</span>}</div>
        {a.status !== 'scheduled' && <p>وضعیت: <b>{STATUS[a.status]}</b></p>}
        {began && a.status !== 'cancelled' && <form className="form" onSubmit={(e) => { e.preventDefault(); status.mutate({ status: 'completed', summary }); }}><Field label="خلاصه برای مراجع (اختیاری)" hint="مراجع این متن را در سابقه‌ی جلسه‌هایش می‌بیند. یادداشت بالینی را در پرونده بنویسید."><textarea className="input" maxLength={4000} value={summary} onChange={(e) => setSummary(e.target.value)} /></Field><div className="row wrap"><button className="btn primary" disabled={status.isPending}>{a.status === 'completed' ? 'ذخیره‌ی خلاصه' : 'جلسه برگزار شد'}</button>{a.status === 'scheduled' && <button type="button" className="btn danger" onClick={() => status.mutate({ status: 'no_show' })}>مراجع نیامد</button>}</div></form>}
        {a.status === 'scheduled' && !began && (moving ? <div className="form"><When day={day} minute={minute} onDay={setDay} onMinute={setMinute} /><div className="row"><button className="btn primary" disabled={move.isPending} onClick={() => move.mutate()}>ثبت زمان تازه</button><button className="btn quiet" onClick={() => setMoving(false)}>انصراف</button></div></div> : <div className="row"><button className="btn" onClick={() => setMoving(true)}>جابه‌جایی</button><button className="btn danger" disabled={status.isPending} onClick={() => status.mutate({ status: 'cancelled' })}>لغو جلسه</button></div>)}
      </div>
    </Modal>
  );
}

interface Rule { weekday: number; startMin: number; endMin: number }
function Hours() {
  const q = useApi<{ rules: Rule[]; daysOff: Day[] }>('/therapist/availability');
  return <Load q={q}>{(d) => <HoursForm key={JSON.stringify(d)} initial={d} />}</Load>;
}
function HoursForm({ initial }: { initial: { rules: Rule[]; daysOff: Day[] } }) {
  const [rules, setRules] = useState(initial.rules);
  const [off, setOff] = useState(initial.daysOff);
  const save = useAct(() => api.put('/therapist/availability', { rules, daysOff: off }), { done: 'ساعت‌های کاری ذخیره شد.' });
  const update = (r: Rule, p: Partial<Rule>) => setRules(rules.map((x) => (x === r ? { ...x, ...p } : x)));
  const add = (weekday: number) => { const last = rules.filter((r) => r.weekday === weekday).at(-1); const startMin = Math.min(1320, last ? last.endMin + 60 : 600); setRules([...rules, { weekday, startMin, endMin: Math.min(1410, startMin + 180) }]); };
  return (
    <div className="cols">
      <section className="card"><header><h2>بازه‌های هفتگی</h2></header><p className="small muted">مراجعان فقط در این ساعت‌ها می‌توانند نوبت بگیرند. نوبت‌های ثبت‌شده تغییر نمی‌کنند.</p>
        {WEEKDAYS.map((w, i) => { const list = rules.filter((r) => r.weekday === i); return <div key={w} className="appt" style={{ alignItems: 'flex-start' }}><b style={{ width: 78, paddingTop: 9 }}>{w}</b><div className="grow stack sm">{list.length === 0 && <span className="faint" style={{ paddingTop: 9 }}>تعطیل</span>}{list.map((r, k) => <div key={k} className="row" style={{ gap: 7 }}><TimeSelect label={`${w}، شروع`} value={r.startMin} onChange={(startMin) => update(r, { startMin })} /><span>تا</span><TimeSelect label={`${w}، پایان`} value={r.endMin} onChange={(endMin) => update(r, { endMin })} /><button className="icon-btn" aria-label={`حذف بازه‌ی ${fmtMinutes(r.startMin)}`} onClick={() => setRules(rules.filter((x) => x !== r))}><Trash2 size={17} /></button></div>)}</div><button className="icon-btn" aria-label={`افزودن بازه به ${w}`} onClick={() => add(i)}><Plus size={19} /></button></div>; })}
      </section>
      <div className="stack lg"><section className="card stack"><h2>روزهای تعطیل</h2><DateInput label="افزودن روز" value={null} min={today()} onChange={(d) => setOff([...new Set([...off, d])].sort())} /><div className="chips">{off.map((d) => <button key={d} className="chip rose" aria-label={`حذف ${fmtDate(d)}`} onClick={() => setOff(off.filter((x) => x !== d))}>{fmtWeekdayDate(d)}<X size={14} /></button>)}</div></section><button className="btn primary" disabled={save.isPending} onClick={() => save.mutate()}>ذخیره‌ی ساعت‌ها</button></div>
    </div>
  );
}
