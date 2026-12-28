import {
  type Activity, addDays, type Appointment, type AssignedProgram, ATTENTION_LABELS, type ClinicalNote, dayRange, fa, fmtAgo, fmtDate, fmtDuration, fmtPercent, fmtPhone, fmtRelativeDay, fmtTime, dayOf,
  type Goal, type JournalEntry, KIND_LABELS, type Mood, type PatientRow, type Program, type SavedReport, type Task, today, toJalali,
} from '@mindset/shared';
import { ArrowRight, CalendarPlus, KeyRound, Lock, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { MoodDetail, MoodMonth } from '../patient/progress.tsx';
import { ProgramProgress } from '../patient/tasks.tsx';
import { describeSchedule, type GoalDraft, GoalForm, type TaskDraft, TaskForm } from '../shared/task-form.tsx';
import { LineChart } from '../ui/charts.tsx';
import { Avatar, Confirm, DateInput, Empty, Load, Modal, Segmented, Tabs } from '../ui/kit.tsx';
import { Weather } from '../ui/weather.tsx';
import { TemporaryPassword } from './patients.tsx';
import { NewReport, ReportList } from './reports.tsx';
import { AppointmentDialog, NewAppointment, STATUS } from './schedule.tsx';

type File = PatientRow & { birthYear: number | null; goals: Goal[]; tasks: Task[]; programs: AssignedProgram[]; appointments: Appointment[] };
const TABS = { overview: 'خلاصه', plan: 'برنامه و تمرین‌ها', mood: 'ثبت حال', activity: 'فعالیت‌ها', journal: 'نوشته‌ها', notes: 'یادداشت بالینی', reports: 'گزارش‌ها' };
type Tab = keyof typeof TABS;

export function PatientPage() {
  const id = useParams().id!;
  const q = useApi<File>(`/therapist/patients/${id}`);
  useTitle(q.data?.name ?? 'پرونده');
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab') as Tab;
  const tab: Tab = asked in TABS ? asked : 'overview';
  const [dialog, setDialog] = useState<'appointment' | 'reset' | null>(null);
  const [password, setPassword] = useState<string | null>(null);
  const reset = useAct(() => api.post<{ password: string }>(`/therapist/patients/${id}/reset-password`), { onDone: (r) => { setDialog(null); setPassword(r.password); } });
  const base = `/therapist/patients/${id}`;
  return (
    <div className="page">
      <Load q={q}>{(p) => (
        <>
          <div><Link to="/patients" className="btn quiet sm no-print" style={{ marginInlineStart: -14 }}><ArrowRight size={17} />مراجعان</Link>
            <div className="page-head"><div className="row"><Avatar name={p.name} size={64} /><div><h1>{p.name}</h1><p className="small">{p.birthYear ? `${fa(toJalali(today()).y - p.birthYear)} ساله، ` : ''}همراه از {fmtDate(p.since)}، {fmtPhone(p.phone)}</p></div></div>
              <div className="row no-print"><button className="btn" onClick={() => setDialog('appointment')}><CalendarPlus size={18} />نوبت</button><button className="icon-btn" aria-label="بازنشانی رمز" title="بازنشانی رمز" onClick={() => setDialog('reset')}><KeyRound size={19} /></button></div></div>
            <div className="chips" style={{ marginTop: 10 }}>{p.focus.map((f) => <span key={f} className="chip">{f}</span>)}{p.attention.map((r) => <span key={r} className={`chip ${r === 'low_mood' || r === 'high_anxiety' ? 'rose' : 'saffron'}`}>{ATTENTION_LABELS[r]}</span>)}</div></div>
          <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} items={TABS} />
          {tab === 'overview' && <OverviewTab p={p} base={base} />}
          {tab === 'plan' && <PlanTab p={p} base={base} />}
          {tab === 'mood' && <MoodTab base={base} />}
          {tab === 'activity' && <ActivityTab base={base} />}
          {tab === 'journal' && <JournalTab base={base} />}
          {tab === 'notes' && <NotesTab base={base} />}
          {tab === 'reports' && <ReportsTab base={base} name={p.name} />}
          {dialog === 'appointment' && <NewAppointment patientId={id} onClose={() => setDialog(null)} />}
          {dialog === 'reset' && <Confirm title="بازنشانی رمز" text={`رمز فعلی ${p.name} از کار می‌افتد و از همه‌ی دستگاه‌ها خارج می‌شود. پیش از این کار از هویت او مطمئن شوید.`} action="ساخت رمز موقت" busy={reset.isPending} onConfirm={() => reset.mutate()} onClose={() => setDialog(null)} />}
          {password && <Modal title="رمز موقت" onClose={() => setPassword(null)}><TemporaryPassword password={password} phone={p.phone} /></Modal>}
        </>
      )}</Load>
    </div>
  );
}

function useMoods(base: string, days: number) {
  const from = addDays(today(), -(days - 1));
  const q = useApi<Mood[]>(`${base}/moods?from=${from}&to=${today()}`);
  const series = (key: 'mood' | 'anxiety' | 'energy' | 'sleepHours') => dayRange(from, today()).map((day) => ({ day, value: q.data?.find((m) => m.day === day)?.[key] ?? null }));
  return { q, series };
}
function OverviewTab({ p, base }: { p: File; base: string }) {
  const { q, series } = useMoods(base, 30);
  const [open, setOpen] = useState<Appointment | null>(null);
  const active = p.programs.filter((x) => x.status === 'active' && x.endDay >= today());
  return (
    <div className="cols">
      <div className="stack lg">
        <section className="card"><header><h2>حال، سی روز اخیر</h2></header><Load q={q}>{(m) => m.length ? <LineChart label="حال" points={series('mood')} min={1} max={5} ticks={[1, 3, 5]} height={190} /> : <p className="muted">در این بازه ثبتی نیست.</p>}</Load></section>
        <section className="card"><header><h2>اضطراب، سی روز اخیر</h2></header><Load q={q}>{(m) => m.length ? <LineChart label="اضطراب" points={series('anxiety')} min={1} max={5} ticks={[1, 3, 5]} height={150} /> : <p className="muted">در این بازه ثبتی نیست.</p>}</Load></section>
      </div>
      <div className="stack lg">
        <section className="card"><header><h2>جلسه‌ها</h2></header>{p.appointments.length ? p.appointments.slice(0, 6).map((a) => <button key={a.id} className="track" onClick={() => setOpen(a)}><span className="grow">{fmtRelativeDay(dayOf(a.startsAt))}، {fmtTime(a.startsAt)}</span><span className={`chip ${a.status === 'scheduled' ? 'teal' : a.status === 'completed' ? '' : 'rose'}`}>{STATUS[a.status]}</span></button>) : <p className="muted">هنوز جلسه‌ای ثبت نشده است.</p>}</section>
        <section className="card"><header><h2>برنامه‌ی جاری</h2>{p.adherence !== null && <span className="small muted">{fmtPercent(p.adherence)} انجام در دو هفته</span>}</header>{active.length ? <div className="stack">{active.map((x) => <ProgramProgress key={x.id} p={x} />)}</div> : <p className="muted">برنامه‌ی فعالی ندارد.</p>}</section>
        <section className="card"><header><h2>هدف‌ها</h2></header>{p.goals.length ? <div className="stack">{p.goals.map((g) => <GoalLine key={g.id} g={g} />)}</div> : <p className="muted">هدفی ثبت نشده است.</p>}</section>
      </div>
      {open && <AppointmentDialog a={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
const GoalLine = ({ g }: { g: Goal }) => <div><div className="row between"><span>{g.title}</span><span className="small muted">{fa(g.progress)} از {fa(g.target)} {g.unit}</span></div><div className="meter"><i style={{ width: `${(g.progress / g.target) * 100}%` }} /></div></div>;

function PlanTab({ p, base }: { p: File; base: string }) {
  const [form, setForm] = useState<'task' | 'goal' | 'program' | null>(null);
  const close = () => setForm(null);
  const addTask = useAct((t: TaskDraft) => api.post(`${base}/tasks`, t), { done: 'تمرین به برنامه‌ی مراجع اضافه شد.', onDone: close });
  const addGoal = useAct((g: GoalDraft) => api.post(`${base}/goals`, g), { done: 'هدف ثبت شد.', onDone: close });
  const remove = useAct((id: string) => api.del(`${base}/tasks/${id}`), { done: 'تمرین از امروز به بعد برداشته شد.' });
  const stop = useAct((id: string) => api.post(`${base}/programs/${id}/stop`), { done: 'برنامه متوقف شد.' });
  const tasks = p.tasks.filter((t) => (!t.endDay || t.endDay >= today()) && !(t.frequency === 'once' && t.doneDays.length));
  const row = (t: Task) => <div key={t.id} className="task"><div className="grow"><b style={{ fontWeight: 560 }}>{t.title}</b><div className="small faint">{KIND_LABELS[t.kind]}، {describeSchedule(t)}{t.startDay > today() ? `، از ${fmtDate(t.startDay)}` : ''}</div></div><span className="small muted">{fa(t.doneDays.filter((d) => d > addDays(today(), -14)).length)} بار در دو هفته</span>{t.byTherapist && !t.programId && <button className="icon-btn" aria-label={`برداشتن ${t.title}`} onClick={() => remove.mutate(t.id)}><Trash2 size={17} /></button>}</div>;
  const mine = tasks.filter((t) => t.byTherapist);
  const own = tasks.filter((t) => !t.byTherapist);
  return (
    <>
      <div className="row wrap"><button className="btn primary" onClick={() => setForm('program')}><Plus size={18} />شروع برنامه</button><button className="btn" onClick={() => setForm('task')}><Plus size={18} />تمرین</button><button className="btn" onClick={() => setForm('goal')}><Plus size={18} />هدف</button></div>
      <div className="cols">
        <div className="stack lg"><section className="card"><header><h2>تمرین‌های شما</h2></header>{mine.length ? mine.map(row) : <p className="muted">هنوز تمرینی نداده‌اید.</p>}</section>{own.length > 0 && <section className="card"><header><h2>کارهای شخصی مراجع</h2></header>{own.map(row)}</section>}</div>
        <div className="stack lg"><section className="card"><header><h2>برنامه‌ها</h2></header>{p.programs.length ? <div className="stack lg">{p.programs.map((x) => <ProgramProgress key={x.id} p={x}>{x.status === 'active' && x.endDay >= today() && <div><button className="btn sm danger" disabled={stop.isPending} onClick={() => stop.mutate(x.id)}>توقف برنامه</button></div>}</ProgramProgress>)}</div> : <p className="muted">برنامه‌ای شروع نشده است.</p>}</section>
          <section className="card"><header><h2>هدف‌ها</h2></header>{p.goals.length ? <div className="stack">{p.goals.map((g) => <GoalLine key={g.id} g={g} />)}</div> : <p className="muted">هدفی ثبت نشده است.</p>}</section></div>
      </div>
      {form === 'task' && <Modal title="تمرین تازه" onClose={close}><TaskForm initialKind="exercise" action="ارسال به مراجع" busy={addTask.isPending} onSubmit={addTask.mutate} /></Modal>}
      {form === 'goal' && <Modal title="هدف تازه" onClose={close}><GoalForm busy={addGoal.isPending} onSubmit={addGoal.mutate} /></Modal>}
      {form === 'program' && <Assign base={base} onClose={close} />}
    </>
  );
}
function Assign({ base, onClose }: { base: string; onClose: () => void }) {
  const q = useApi<Program[]>('/therapist/programs');
  const [id, setId] = useState<string | null>(null);
  const [start, setStart] = useState(today());
  const act = useAct(() => api.post(`${base}/programs`, { programId: id, startDay: start }), { done: 'برنامه شروع شد.', onDone: onClose });
  return <Modal title="شروع برنامه" onClose={onClose}><Load q={q}>{(list) => list.length ? <div className="form"><div className="stack sm" role="radiogroup" aria-label="برنامه">{list.map((p) => <button key={p.id} role="radio" aria-checked={id === p.id} className="pick" onClick={() => setId(p.id)}><span><b>{p.title}</b><span className="small muted" style={{ display: 'block' }}>{p.summary}</span><span className="small faint">{fa(p.weeks)} هفته، {fa(p.items.length)} تمرین</span></span></button>)}</div><DateInput label="تاریخ شروع" value={start} min={today()} onChange={setStart} /><button className="btn primary" disabled={!id || act.isPending} onClick={() => act.mutate()}>شروع برای این مراجع</button></div> : <Empty title="هنوز برنامه‌ای نساخته‌اید"><Link className="btn" to="/programs">ساخت برنامه</Link></Empty>}</Load></Modal>;
}

function MoodTab({ base }: { base: string }) {
  const [days, setDays] = useState(30);
  const { q, series } = useMoods(base, days);
  return (
    <>
      <div><Segmented label="بازه" value={days} onChange={setDays} items={[[14, 'دو هفته'], [30, 'یک ماه'], [90, 'سه ماه']]} /></div>
      <Load q={q}>{(moods) => moods.length === 0 ? <Empty title="در این بازه ثبتی نیست" /> : (
        <><div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))' }}>{([['mood', 'حال', 1, 5, [1, 3, 5]], ['anxiety', 'اضطراب', 1, 5, [1, 3, 5]], ['energy', 'انرژی', 1, 5, [1, 3, 5]], ['sleepHours', 'ساعت خواب', 0, 12, [0, 6, 12]]] as const).map(([k, l, min, max, ticks]) => <section key={k} className="card"><header><h3>{l}</h3></header><LineChart label={l} points={series(k)} min={min} max={max} ticks={[...ticks]} height={150} /></section>)}</div>
          <div className="cols"><section className="card"><header><h2>ثبت‌ها و یادداشت‌ها</h2></header>{[...moods].reverse().slice(0, 12).map((m) => <div key={m.day} style={{ borderTop: '1px solid var(--line)', padding: '16px 0' }}><p className="small faint">{fmtDate(m.day)}</p><MoodDetail m={m} /></div>)}</section><section className="card"><MoodMonth base={base} /></section></div></>
      )}</Load>
    </>
  );
}
function ActivityTab({ base }: { base: string }) {
  const q = useApi<Activity[]>(`${base}/activities`);
  return <Load q={q}>{(list) => list.length ? <section className="card scroll-x"><table style={{ minWidth: 480 }}><thead><tr><th>فعالیت</th><th>نوع</th><th>مدت</th><th>امتیاز</th><th>زمان</th></tr></thead><tbody>{list.map((a) => <tr key={a.id}><td><b style={{ fontWeight: 560 }}>{a.title}</b></td><td className="small muted">{KIND_LABELS[a.kind]}</td><td>{fmtDuration(a.seconds)}</td><td>{a.score === null ? <span className="faint">–</span> : fa(a.score)}</td><td className="small faint">{fmtAgo(a.at)}</td></tr>)}</tbody></table></section> : <Empty title="هنوز فعالیتی ثبت نشده است" />}</Load>;
}
function JournalTab({ base }: { base: string }) {
  const q = useApi<JournalEntry[]>(`${base}/journal`);
  return <><p className="notice"><Lock size={17} />فقط نوشته‌هایی که مراجع خودش هم‌رسانی کرده اینجا دیده می‌شوند.</p><Load q={q}>{(list) => list.length ? <>{list.map((e) => <article key={e.id} className="card"><header><div className="row">{e.mood ? <Weather level={e.mood} size={36} /> : <NotebookPen size={20} />}<div>{e.title && <h3>{e.title}</h3>}<span className="small faint">{fmtAgo(e.createdAt)}</span></div></div></header><p className="pre" style={{ maxWidth: '72ch' }}>{e.body}</p></article>)}</> : <Empty title="نوشته‌ی هم‌رسانی‌شده‌ای نیست" />}</Load></>;
}

const NOTE_KINDS: Record<ClinicalNote['kind'], string> = { session: 'جلسه', observation: 'مشاهده', plan: 'طرح درمان' };
function NotesTab({ base }: { base: string }) {
  const q = useApi<ClinicalNote[]>(`${base}/notes`);
  const [editing, setEditing] = useState<ClinicalNote | null>(null);
  const [kind, setKind] = useState<ClinicalNote['kind']>('session');
  const [body, setBody] = useState('');
  const [removing, setRemoving] = useState<ClinicalNote | null>(null);
  const clear = () => { setEditing(null); setBody(''); setKind('session'); };
  const save = useAct(() => (editing ? api.put(`${base}/notes/${editing.id}`, { kind, body }) : api.post(`${base}/notes`, { kind, body })), { done: 'یادداشت ذخیره شد.', onDone: clear });
  const remove = useAct((id: string) => api.del(`${base}/notes/${id}`), { done: 'یادداشت حذف شد.', onDone: () => { setRemoving(null); clear(); } });
  return (
    <>
      <p className="notice"><Lock size={17} />این یادداشت‌ها رمزنگاری می‌شوند و فقط خود شما آن‌ها را می‌بینید؛ نه مراجع و نه درمانگران دیگر.</p>
      <form className="card form" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}><div><Segmented label="نوع یادداشت" value={kind} onChange={setKind} items={Object.entries(NOTE_KINDS) as [ClinicalNote['kind'], string][]} /></div><textarea className="input" aria-label="متن یادداشت" required maxLength={20000} style={{ minHeight: 150 }} value={body} onChange={(e) => setBody(e.target.value)} placeholder="یادداشت بالینی" /><div className="row"><button className="btn primary" disabled={!body.trim() || save.isPending}>{editing ? 'ذخیره‌ی ویرایش' : 'افزودن یادداشت'}</button>{editing && <button type="button" className="btn quiet" onClick={clear}>انصراف</button>}</div></form>
      <Load q={q}>{(list) => <>{list.map((n) => <article key={n.id} className="card"><header><div className="row"><span className="chip teal">{NOTE_KINDS[n.kind]}</span><span className="small faint">{fmtDate(dayOf(n.createdAt))}، {fmtTime(n.createdAt)}</span></div><div className="row" style={{ gap: 0 }}><button className="icon-btn" aria-label="ویرایش" onClick={() => { setEditing(n); setKind(n.kind); setBody(n.body); window.scrollTo({ top: 200, behavior: 'smooth' }); }}><Pencil size={17} /></button><button className="icon-btn" aria-label="حذف" onClick={() => setRemoving(n)}><Trash2 size={17} /></button></div></header><p className="pre">{n.body}</p></article>)}</>}</Load>
      {removing && <Confirm title="حذف یادداشت" text="این یادداشت برای همیشه پاک می‌شود." action="حذف" busy={remove.isPending} onConfirm={() => remove.mutate(removing.id)} onClose={() => setRemoving(null)} />}
    </>
  );
}
function ReportsTab({ base, name }: { base: string; name: string }) {
  const q = useApi<SavedReport[]>(`${base}/reports`);
  const [open, setOpen] = useState(false);
  return <><div><button className="btn primary" onClick={() => setOpen(true)}><Plus size={18} />گزارش تازه</button></div><Load q={q}>{(list) => <ReportList list={list} name={name} />}</Load>{open && <NewReport base={base} onClose={() => setOpen(false)} />}</>;
}
