import { addDays, dayOf, dayRange, fa, findItem, fmtRelativeDay, fmtTime, type Goal, itemPath, KIND_LABELS, MOOD_LEVELS, MOODS, type MoodLevel, partOfDay, today, type TodayView, toJalali, VERSES } from '@mindset/shared';
import { ChevronLeft, Leaf, Minus, Music2, Plus, Puzzle, Video } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle, useUser } from '../lib/hooks.tsx';
import { LineChart } from '../ui/charts.tsx';
import { Empty, Load, Name } from '../ui/kit.tsx';
import { Sky, Weather } from '../ui/weather.tsx';
import { TaskRow } from './tasks.tsx';

const GREETING = { morning: 'صبح بخیر', noon: 'ظهر بخیر', evening: 'عصر بخیر', night: 'شب بخیر' };
export const ITEM_ICONS = { exercise: Leaf, game: Puzzle, audio: Music2 } as Record<string, typeof Leaf>;

export function Today() {
  useTitle('امروز');
  const q = useApi<TodayView>('/patient/today');
  return <Load q={q}>{(v) => <TodayContent v={v} />}</Load>;
}

function TodayContent({ v }: { v: TodayView }) {
  const me = useUser();
  const go = useNavigate();
  const [hover, setHover] = useState<number | null>(null);
  const level = hover ?? v.mood?.mood ?? 0;
  const done = v.tasks.filter((t) => t.done).length;
  const verse = VERSES[toJalali(today()).d % VERSES.length]!;
  const appt = v.nextAppointment;
  return (
    <div className="page">
      <Sky level={level}>
        <div className="sky-top">
          <p style={{ margin: 0 }}>{GREETING[partOfDay()]}، {me.name.split(' ')[0]}</p>
          <h1>{v.mood ? `هوای دلتان ${MOODS[v.mood.mood as MoodLevel].weather} است` : 'هوای دلتان چطور است؟'}</h1>
          <p>{v.mood ? MOODS[v.mood.mood as MoodLevel].line : 'نزدیک‌ترین حال‌وهوا را انتخاب کنید.'}</p>
        </div>
        {v.mood ? (
          <div className="sky-foot">
            <Weather level={v.mood.mood} size={40} />
            <span className="grow small">{v.streak > 1 ? `${fa(v.streak)} روز پیاپی حالتان را ثبت کرده‌اید.` : 'حال امروز ثبت شد.'}</span>
            <Link to="/mood" className="btn sm">ویرایش ثبت امروز</Link>
          </div>
        ) : (
          <div className="moods" role="group" aria-label="حال امروز" onPointerLeave={() => setHover(null)}>
            {MOOD_LEVELS.map((m) => <button key={m} className="mood-btn" onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(m)} onFocus={() => setHover(m)} onBlur={() => setHover(null)} onClick={() => void go(`/mood?level=${m}`)}><Weather level={m} />{MOODS[m].weather}</button>)}
          </div>
        )}
      </Sky>

      <div className="cols">
        <div className="stack lg">
          <section className="card">
            <header><h2>برنامه‌ی امروز</h2>{v.tasks.length > 0 && <span className="small muted">{fa(done)} از {fa(v.tasks.length)}</span>}</header>
            {v.tasks.length ? (
              <><div className="meter" style={{ marginBottom: 8 }}><i style={{ width: `${(done / v.tasks.length) * 100}%` }} /></div>{v.tasks.map((t) => <TaskRow key={t.id} task={t} day={today()} />)}</>
            ) : <Empty title="امروز کاری در برنامه نیست" text="می‌توانید خودتان یک کار کوچک اضافه کنید."><Link className="btn" to="/tasks">افزودن کار</Link></Empty>}
          </section>
          <section className="card">
            <header><h2>هفته‌ای که گذشت</h2><Link className="btn quiet sm" to="/progress">مسیر من</Link></header>
            {v.week.length > 1
              ? <LineChart label="حال" table={false} points={dayRange(addDays(today(), -6), today()).map((day) => ({ day, value: v.week.find((m) => m.day === day)?.mood ?? null }))} min={1} max={5} ticks={[1, 3, 5]} />
              : <p className="muted">بعد از چند روز ثبت حال، روند هفته را اینجا می‌بینید.</p>}
          </section>
        </div>
        <div className="stack lg">
          <section className="card">
            <header><h2>جلسه‌ی بعدی</h2></header>
            {appt ? (
              <div className="stack">
                <div className="row"><div className="datebox"><b>{fa(toJalali(dayOf(appt.startsAt)).d)}</b>{fmtRelativeDay(dayOf(appt.startsAt))}</div><div><b>ساعت {fmtTime(appt.startsAt)}</b><div className="small muted">با <Name>{appt.therapistName}</Name>، {appt.mode === 'online' ? 'آنلاین' : 'حضوری'}</div></div></div>
                {appt.roomUrl && <a className="btn primary" href={appt.roomUrl} target="_blank" rel="noreferrer"><Video size={18} />ورود به جلسه</a>}
                <Link className="btn sm" to="/appointments">جزئیات و تغییر نوبت</Link>
              </div>
            ) : <div className="stack"><p className="muted">نوبتی پیش رو ندارید.</p><Link className="btn" to="/appointments">گرفتن نوبت</Link></div>}
          </section>
          <section className="card">
            <header><h2>پیشنهاد برای شما</h2></header>
            {v.recommendations.map((r) => { const item = findItem(r.kind, r.refId)!; const Icon = ITEM_ICONS[r.kind] ?? Leaf; return <Link key={r.refId} className="rec" to={itemPath(r.kind, r.refId)!} aria-label={`${KIND_LABELS[r.kind]}: ${item.title}`}><span className="glyph"><Icon size={20} /></span><span><b>{item.title}</b><span className="small muted" style={{ display: 'block' }}>{r.reason}</span></span><ChevronLeft size={18} className="faint" /></Link>; })}
          </section>
          <section className="card">
            <header><h2>هدف‌ها</h2><Link className="btn quiet sm" to="/tasks">همه</Link></header>
            {v.goals.length ? <div className="stack">{v.goals.slice(0, 3).map((g) => <GoalRow key={g.id} goal={g} />)}</div> : <p className="muted">هنوز هدفی ندارید. یک هدف کوچک و مشخص شروع خوبی است.</p>}
          </section>
          <blockquote className="verse">{verse.text.split(' / ').map((l) => <span key={l} style={{ display: 'block' }}>{l}</span>)}<cite>{verse.by}</cite></blockquote>
        </div>
      </div>
    </div>
  );
}

export function GoalRow({ goal }: { goal: Goal }) {
  const act = useAct((progress: number) => api.patch(`/patient/goals/${goal.id}`, { progress }));
  return (
    <div>
      <div className="row between"><b style={{ fontWeight: 560 }} className="grow">{goal.title}</b>
        <span className="row" style={{ gap: 2 }}><button className="icon-btn" aria-label={`یکی کم از ${goal.title}`} disabled={act.isPending || goal.progress === 0} onClick={() => act.mutate(goal.progress - 1)}><Minus size={17} /></button><button className="icon-btn" aria-label={`یکی بیشتر برای ${goal.title}`} disabled={act.isPending || goal.progress >= goal.target} onClick={() => act.mutate(goal.progress + 1)}><Plus size={17} /></button></span>
      </div>
      <div className="meter"><i style={{ width: `${(goal.progress / goal.target) * 100}%` }} /></div>
      <div className="small muted">{fa(goal.progress)} از {fa(goal.target)} {goal.unit}{goal.byTherapist ? '، پیشنهاد درمانگر' : ''}</div>
    </div>
  );
}
