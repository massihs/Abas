import { addDays, type Appointment, ATTENTION_LABELS, dayOf, dayRange, fa, fmtAgo, fmtDayMonth, fmtRelativeDay, fmtTime, KIND_LABELS, MOODS, type MoodLevel, type PatientRow, today, toJalali } from '@mindset/shared';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useApi, useTitle, useUser } from '../lib/hooks.tsx';
import { MoodKey, MoodTile } from '../ui/art.tsx';
import { Hero, nowView } from '../ui/hero.tsx';
import { Avatar, Empty, Load, Name } from '../ui/kit.tsx';
import { Weather } from '../ui/weather.tsx';
import { AppointmentDialog } from './schedule.tsx';

interface Data { patients: PatientRow[]; appointments: Appointment[]; feed: { patientId: string; name: string; kind: 'mood' | 'exercise' | 'game' | 'audio' | 'journal'; title: string | null; value: number | null; at: string }[] }
export function Overview() {
  useTitle('نمای کلی');
  const me = useUser();
  const q = useApi<Data>('/therapist/overview');
  const [open, setOpen] = useState<Appointment | null>(null);
  const d = q.data;
  const todays = d?.appointments.filter((a) => dayOf(a.startsAt) === today()) ?? [];
  return (
    <div className="page">
      <Hero view={nowView()} title={<>سلام <Name>{me.name}</Name></>} text={d && (todays.length ? `امروز ${fa(todays.length)} جلسه دارید. ${todays.some((a) => new Date(a.startsAt) > new Date()) ? `بعدی ساعت ${fmtTime(todays.find((a) => new Date(a.startsAt) > new Date())!.startsAt)}.` : ''}` : 'امروز جلسه‌ای ندارید.')} />
      <Load q={q}>{(d) => {
        const later = d.appointments.filter((a) => dayOf(a.startsAt) > today()).slice(0, 5);
        const attention = d.patients.filter((p) => p.attention.length);
        const logged = d.patients.filter((p) => p.lastMood?.day === today()).length;
        const days = dayRange(addDays(today(), -13), today());
        const row = (a: Appointment, withDay: boolean) => <button key={a.id} className="track" onClick={() => setOpen(a)}><Avatar name={a.patientName} size={48} /><span className="grow"><b>{a.patientName}</b><span className="small muted" style={{ display: 'block' }}>{a.mode === 'online' ? 'آنلاین' : 'حضوری'}{a.topic && `، ${a.topic}`}</span></span><b>{withDay && `${fmtRelativeDay(dayOf(a.startsAt))}، `}{fmtTime(a.startsAt)}</b></button>;
        return (
          <>
            <div className="stats">{([['مراجعان فعال', d.patients.length], ['جلسه در هفت روز آینده', d.appointments.filter((a) => a.status === 'scheduled').length], ['ثبت حال امروز', logged], ['نیازمند توجه', attention.length]] as const).map(([l, n]) => <div key={l} className="stat"><b>{fa(n)}</b><span className="small muted">{l}</span></div>)}</div>
            {d.patients.length > 0 && (
              <section className="wall"><header><div><h2>دیوار حال مراجعان</h2><p className="small" style={{ color: 'var(--ink-2)' }}>چهارده روز اخیر، امروز در سمت چپ</p></div><MoodKey /></header>
                <div className="moodwall">
                  <div><span /><span className="days" aria-hidden="true">{days.map((x) => <span key={x}>{fa(toJalali(x).d)}</span>)}</span><span className="last" /></div>
                  {d.patients.map((p) => <Link key={p.id} to={`/patients/${p.id}`}><span className="row"><Avatar name={p.name} size={36} /><b className="clip">{p.name}</b></span><span className="days" role="img" aria-label={`حال ${p.name}: ${p.moodTrend.map((v) => (v ? MOODS[v as MoodLevel].weather : 'بدون ثبت')).join('، ')}`}>{p.moodTrend.map((v, i) => <span key={i} title={`${fmtDayMonth(days[i]!)}: ${v ? MOODS[v as MoodLevel].weather : 'بدون ثبت'}`}><MoodTile level={v} /></span>)}</span><span className="small last" style={{ color: 'var(--ink-2)' }}>{p.nextAppointment ? `جلسه: ${fmtRelativeDay(dayOf(p.nextAppointment))}` : 'بدون نوبت'}</span></Link>)}
                </div>
              </section>
            )}
            <div className="cols">
              <div className="stack lg">
                <section className="card"><header><h2>نیازمند توجه</h2></header>
                  {attention.length ? attention.map((p) => <Link key={p.id} to={`/patients/${p.id}`} className="track"><Avatar name={p.name} size={48} /><span className="grow"><b>{p.name}</b><span className="chips" style={{ marginTop: 4, gap: 5 }}>{p.attention.map((r) => <span key={r} className={`chip ${r === 'low_mood' || r === 'high_anxiety' ? 'rose' : 'saffron'}`}>{ATTENTION_LABELS[r]}</span>)}</span></span><ChevronLeft size={20} className="faint" /></Link>) : <p className="muted">در داده‌های اخیر نشانه‌ی ویژه‌ای نیست.</p>}
                  <p className="small faint" style={{ marginTop: 12 }}>این نشانه‌ها از خودگزارش مراجعان محاسبه می‌شوند و جای قضاوت بالینی را نمی‌گیرند.</p>
                </section>
                <section className="card"><header><h2>فعالیت‌های اخیر</h2></header>
                  {d.feed.length ? d.feed.map((f, i) => <Link key={i} to={`/patients/${f.patientId}${f.kind === 'journal' ? '?tab=journal' : ''}`} className="track">{f.kind === 'mood' ? <Weather level={f.value!} size={42} /> : <Avatar name={f.name} size={42} />}<span className="grow"><b>{f.name}</b><span className="small muted" style={{ display: 'block' }}>{f.kind === 'mood' ? `ثبت حال: ${MOODS[f.value as MoodLevel].plain}` : f.kind === 'journal' ? 'نوشته‌ای را هم‌رسانی کرد' : `${KIND_LABELS[f.kind]}: ${f.title}`}</span></span><span className="small faint">{fmtAgo(f.at)}</span></Link>) : <p className="muted">در هفته‌ی اخیر فعالیتی ثبت نشده است.</p>}
                </section>
              </div>
              <section className="card"><header><h2>جلسه‌ها</h2><Link className="btn quiet sm" to="/appointments">تقویم</Link></header>
                {todays.length > 0 && <><h3>امروز</h3>{todays.map((a) => row(a, false))}</>}{later.length > 0 && <><h3 style={{ marginTop: 14 }}>روزهای آینده</h3>{later.map((a) => row(a, true))}</>}
                {!todays.length && !later.length && <Empty title="جلسه‌ای در پیش نیست" />}
              </section>
            </div>
          </>
        );
      }}</Load>
      {open && <AppointmentDialog a={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
