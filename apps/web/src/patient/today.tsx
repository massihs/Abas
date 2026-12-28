import { addDays, AUDIO_TRACKS, dayOf, dayRange, EXERCISES, fa, findItem, fmtRelativeDay, fmtTime, type Goal, itemPath, KIND_LABELS, MOOD_LEVELS, MONTHS, MOODS, type MoodLevel, partOfDay, today, type TodayView, toJalali, VERSES, weekdayOf, WEEKDAYS, WEEKDAYS_SHORT } from '@mindset/shared';
import { Minus, Plus, Video } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle, useUser } from '../lib/hooks.tsx';
import { MOOD_VIEWS, MoodTile, MoodWindow } from '../ui/art.tsx';
import { Cover, exerciseView, GameArt, trackView } from '../ui/covers.tsx';
import { Hero, nowView } from '../ui/hero.tsx';
import { cx, Empty, Load, Name } from '../ui/kit.tsx';
import { TaskRow } from './tasks.tsx';

const GREETING = { morning: 'صبح بخیر', noon: 'ظهر بخیر', evening: 'عصر بخیر', night: 'شب بخیر' };
/** The cover of a library item, wherever it is suggested. */
function ItemArt({ kind, id }: { kind: string; id: string }) {
  if (kind === 'game') return <GameArt id={id} />;
  const track = AUDIO_TRACKS.find((t) => t.id === id);
  return <Cover view={track ? trackView(track) : exerciseView(EXERCISES.find((e) => e.id === id)!)} />;
}

export function Today() {
  useTitle('امروز');
  const q = useApi<TodayView>('/patient/today');
  return <Load q={q}>{(v) => <TodayContent v={v} />}</Load>;
}

function TodayContent({ v }: { v: TodayView }) {
  const me = useUser();
  const go = useNavigate();
  const [hover, setHover] = useState<number | null>(null);
  const done = v.tasks.filter((t) => t.done).length;
  const verse = VERSES[toJalali(today()).d % VERSES.length]!;
  const appt = v.nextAppointment;
  const shown = hover ?? v.mood?.mood;
  const day = (d: string) => v.week.find((m) => m.day === d)?.mood ?? null;
  return (
    <div className="page">
      <Hero size="tall" fixed={!!shown} view={shown ? MOOD_VIEWS[shown]! : nowView()} title={v.mood ? `هوای دلتان ${MOODS[v.mood.mood as MoodLevel].weather} است` : 'هوای دلتان چطور است؟'}
        text={`${GREETING[partOfDay()]} ${me.name.split(' ')[0]}. ${v.mood ? MOODS[v.mood.mood as MoodLevel].line : 'نزدیک‌ترین پنجره را باز کنید.'}`}>
        {v.mood ? (
          <div className="said"><MoodTile level={v.mood.mood} /><div><b>{v.streak > 1 ? `${fa(v.streak)} روز پیاپی حالتان را ثبت کرده‌اید.` : 'کاشی امروز روی دیوار نشست.'}</b></div><Link to="/mood" className="btn">ویرایش ثبت امروز</Link></div>
        ) : (
          <div className="moods" role="group" aria-label="حال امروز" onPointerLeave={() => setHover(null)}>
            {MOOD_LEVELS.map((m) => <button key={m} className="mood-btn" onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(m)} onFocus={() => setHover(m)} onBlur={() => setHover(null)} onClick={() => void go(`/mood?level=${m}`)}><MoodWindow level={m} /><span>{MOODS[m].weather}</span></button>)}
          </div>
        )}
      </Hero>

      <div className="cols">
        <div className="stack lg">
        <section className="card">
          <header><h2>برنامه‌ی امروز</h2>{v.tasks.length > 0 && <span className="row"><span className="small muted">{fa(done)} از {fa(v.tasks.length)}</span><span className="count" aria-hidden="true">{v.tasks.map((t, i) => <i key={t.id} className={i < done ? 'on' : undefined} />)}</span></span>}</header>
          {v.tasks.length ? v.tasks.map((t) => <TaskRow key={t.id} task={t} day={today()} />)
            : <Empty title="امروز کاری در برنامه نیست" text="می‌توانید خودتان یک کار کوچک اضافه کنید."><Link className="btn" to="/tasks">افزودن کار</Link></Empty>}
        </section>
        <section className="stack">
          <h2>پیشنهاد برای شما</h2>
          <div className="recs">{v.recommendations.map((r) => { const item = findItem(r.kind, r.refId)!; return <Link key={r.refId} className="rec" to={itemPath(r.kind, r.refId)!} aria-label={`${KIND_LABELS[r.kind]}: ${item.title}`}><span className="pic"><ItemArt kind={r.kind} id={r.refId} /></span><span><span className="small faint">{KIND_LABELS[r.kind]}</span><h3>{item.title}</h3><span className="small muted">{r.reason}</span></span></Link>; })}</div>
        </section>
        </div>
        <div className="stack lg">
          {appt ? (
            <section className="next"><h2>جلسه‌ی بعدی</h2>
              <div className="big"><b>{fa(toJalali(dayOf(appt.startsAt)).d)}</b><div><b>{MONTHS[toJalali(dayOf(appt.startsAt)).m - 1]}، {fmtRelativeDay(dayOf(appt.startsAt))}</b><div>ساعت {fmtTime(appt.startsAt)}</div><div>با <Name>{appt.therapistName}</Name>، {appt.mode === 'online' ? 'آنلاین' : 'حضوری'}</div></div></div>
              <div className="row wrap">{appt.roomUrl && <a className="btn" href={appt.roomUrl} target="_blank" rel="noreferrer"><Video size={18} />ورود به جلسه</a>}<Link className={cx('btn', appt.roomUrl && 'ghost')} to="/appointments">جزئیات نوبت</Link></div>
            </section>
          ) : <section className="next free"><h2>جلسه‌ی بعدی</h2><p>نوبتی پیش رو ندارید.</p><div><Link className="btn" to="/appointments">گرفتن نوبت</Link></div></section>}
          <section className="wall">
            <header><h2>هفته‌ای که گذشت</h2><Link className="btn sm" to="/progress">دیوار من</Link></header>
            <div className="week-tiles">{dayRange(addDays(today(), -6), today()).map((d) => <span key={d} className={d === today() ? 'now' : undefined} role="img" aria-label={`${WEEKDAYS[weekdayOf(d)]}: ${day(d) ? MOODS[day(d) as MoodLevel].weather : 'بدون ثبت'}`}><MoodTile level={day(d)} /><span aria-hidden="true">{WEEKDAYS_SHORT[weekdayOf(d)]}</span></span>)}</div>
          </section>
        <section className="card">
          <header><h2>هدف‌ها</h2><Link className="btn quiet sm" to="/tasks">همه</Link></header>
          {v.goals.length ? <div className="stack lg">{v.goals.slice(0, 3).map((g) => <GoalRow key={g.id} goal={g} />)}</div> : <p className="muted">هنوز هدفی ندارید. یک هدف کوچک و مشخص شروع خوبی است.</p>}
        </section>
        </div>
      </div>
      <blockquote className="verse"><div className="lines">{verse.text.split(' / ').map((l) => <span key={l}>{l}</span>)}</div><cite>{verse.by}</cite></blockquote>
    </div>
  );
}

export function GoalRow({ goal }: { goal: Goal }) {
  const act = useAct((progress: number) => api.patch(`/patient/goals/${goal.id}`, { progress }));
  return (
    <div>
      <div className="row between"><b className="grow">{goal.title}</b>
        <span className="row" style={{ gap: 2 }}><button className="icon-btn" aria-label={`یکی کم از ${goal.title}`} disabled={act.isPending || goal.progress === 0} onClick={() => act.mutate(goal.progress - 1)}><Minus size={17} /></button><button className="icon-btn" aria-label={`یکی بیشتر برای ${goal.title}`} disabled={act.isPending || goal.progress >= goal.target} onClick={() => act.mutate(goal.progress + 1)}><Plus size={17} /></button></span>
      </div>
      <div className="meter"><i style={{ width: `${(goal.progress / goal.target) * 100}%` }} /></div>
      <div className="small muted">{fa(goal.progress)} از {fa(goal.target)} {goal.unit}{goal.byTherapist ? '، پیشنهاد درمانگر' : ''}</div>
    </div>
  );
}
