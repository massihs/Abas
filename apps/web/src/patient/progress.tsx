import { EMOTIONS, endOfMonth, fa, fmtDate, fmtDayMonth, fromJalali, type Mood, MONTHS, MOOD_LEVELS, MOODS, type MoodLevel, type ReportData, type SavedReport, SCALE_LABELS, today, toJalali } from '@mindset/shared';
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { useApi, useTitle } from '../lib/hooks.tsx';
import { ReportView } from '../shared/report.tsx';
import { cx, Empty, JalaliMonth, Load, Modal, Name, Segmented } from '../ui/kit.tsx';
import { MoodKey, MoodTile } from '../ui/art.tsx';
import { Hero } from '../ui/hero.tsx';
import { Weather } from '../ui/weather.tsx';

export function MoodMonth({ base, children }: { base: string; children?: ReactNode }) {
  const [month, setMonth] = useState(() => { const { y, m } = toJalali(today()); return { y, m }; });
  const [open, setOpen] = useState<Mood | null>(null);
  const first = fromJalali({ ...month, d: 1 });
  const q = useApi<Mood[]>(`${base}/moods?from=${first}&to=${endOfMonth(first)}`);
  const wall = (
    <section className="wall tilewall">
      <JalaliMonth month={month} onMonth={setMonth} max={today()} day={(d, n) => {
        const m = q.data?.find((x) => x.day === d);
        return m ? <button className="day tap" aria-label={`${fmtDayMonth(d)}: ${MOODS[m.mood as MoodLevel].weather}`} onClick={() => setOpen(m)}><MoodTile level={m.mood} /><small>{fa(n)}</small></button> : <span className={cx('day', d === today() && 'today')}><MoodTile level={null} /><span>{fa(n)}</span></span>;
      }} />
      {!children && <div style={{ marginTop: 18 }}><MoodKey /></div>}
      {open && <Modal title={fmtDate(open.day)} onClose={() => setOpen(null)}><MoodDetail m={open} /></Modal>}
    </section>
  );
  if (!children) return wall;
  const count = (l: number) => q.data?.filter((m) => m.mood === l).length ?? 0;
  const top = Math.max(1, ...MOOD_LEVELS.map(count));
  return (
    <div className="cols">{wall}
      <div className="stack lg"><section className="card"><b className="huge">{fa(q.data?.length ?? 0)}</b><h2>کاشی در {MONTHS[month.m - 1]}</h2>
        <ul className="tally">{[...MOOD_LEVELS].reverse().map((l) => <li key={l}><span className="seal"><MoodTile level={l} /></span><span>{MOODS[l].weather}</span><span className="rail"><i style={{ width: `${(count(l) / top) * 100}%`, minWidth: count(l) ? 3 : 0 }} /></span><b>{fa(count(l))} روز</b></li>)}</ul></section>{children}</div>
    </div>
  );
}
export function MoodDetail({ m }: { m: Mood }) {
  return (
    <div className="stack"><div className="row"><Weather level={m.mood} size={54} /><div><h3>{MOODS[m.mood as MoodLevel].weather}</h3><span className="small muted">حال: {MOODS[m.mood as MoodLevel].plain}</span></div></div>
      <div className="chips"><span className="chip">انرژی: {SCALE_LABELS[m.energy - 1]}</span><span className="chip">اضطراب: {SCALE_LABELS[m.anxiety - 1]}</span>{m.sleepHours !== null && <span className="chip">خواب: {fa(m.sleepHours)} ساعت</span>}</div>
      {m.emotions.length > 0 && <div className="chips">{m.emotions.map((e) => <span key={e} className="chip teal">{EMOTIONS[e]}</span>)}</div>}{m.note && <p className="pre">{m.note}</p>}</div>
  );
}

export function Progress() {
  useTitle('مسیر من');
  const [period, setPeriod] = useState<'week' | 'month'>('month');
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<SavedReport | null>(null);
  const q = useApi<ReportData>(`/patient/report?period=${period}&offset=${offset}`);
  const saved = useApi<SavedReport[]>('/patient/reports');
  return (
    <div className="page">
      <Hero view={{ hour: 'day', fx: ['clouds', 'birds', 'path'], seed: 17 }} title="مسیر من" text="هر روزی که حالتان را ثبت می‌کنید، یک کاشی به دیوار شما اضافه می‌شود. به نقش کلی نگاه کنید، نه به یک کاشی."><Segmented label="دوره" value={period} onChange={(p) => { setPeriod(p); setOffset(0); }} items={[['week', 'هفتگی'], ['month', 'ماهانه']]} /></Hero>
      <MoodMonth base="/patient"><>{!!saved.data?.length && <section className="card"><header><h2>گزارش‌های درمانگر</h2></header>{saved.data.map((r) => <button key={r.id} className="track" onClick={() => setOpen(r)}><span className="glyph"><FileText size={20} /></span><span className="grow"><b>{fmtDayMonth(r.from)} تا {fmtDate(r.to)}</b><span className="small muted clip" style={{ display: 'block' }}>{r.comment}</span></span><ChevronLeft size={18} className="faint" /></button>)}</section>}</></MoodMonth>
      <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}><button className="icon-btn" aria-label="دوره‌ی قبل" onClick={() => setOffset(offset + 1)}><ChevronRight size={20} /></button><h2>{q.data ? `${fmtDayMonth(q.data.from)} تا ${fmtDate(q.data.to)}` : '…'}</h2><button className="icon-btn" aria-label="دوره‌ی بعد" disabled={offset === 0} onClick={() => setOffset(offset - 1)}><ChevronLeft size={20} /></button></div>
      <Load q={q}>{(data) => data.loggedDays === 0 && data.activities.length === 0 ? <Empty icon={<Weather level={3} size={60} />} title="برای این دوره ثبتی نیست" text="با ثبت حال روزانه، اینجا کم‌کم پر می‌شود."><Link className="btn primary" to="/mood">ثبت حال امروز</Link></Empty> : <ReportView data={data} />}</Load>
      {open && <Modal wide title="گزارش درمانگر" onClose={() => setOpen(null)}>{open.comment && <div className="notice" style={{ marginBottom: 18, display: 'block' }}><b><Name>{open.therapistName}</Name></b><p className="pre">{open.comment}</p></div>}<ReportView data={open.data} /></Modal>}
    </div>
  );
}
