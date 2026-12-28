import { addDays, type AssignedProgram, type Day, dayRange, diffDays, fa, fmtDate, fmtDayMonth, fmtPercent, fmtRelativeDay, type Goal, isDue, itemPath, type Task, today, type TodayTask, toJalali, weekdayOf, WEEKDAYS, WEEKDAYS_SHORT } from '@mindset/shared';
import { Check, ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { describeSchedule, type GoalDraft, GoalForm, type TaskDraft, TaskForm } from '../shared/task-form.tsx';
import { Hero } from '../ui/hero.tsx';
import { Confirm, cx, Empty, Load, Modal } from '../ui/kit.tsx';
import { GoalRow } from './today.tsx';

export function TaskRow({ task, day, onRemove }: { task: TodayTask; day: Day; onRemove?: () => void }) {
  const act = useAct((done: boolean) => api.put(`/patient/tasks/${task.id}/done`, { day, done }));
  const done = act.isPending ? act.variables : task.done;
  const path = day === today() ? itemPath(task.kind, task.refId) : null;
  return (
    <div className={cx('task', done && 'done')}>
      <button className="tick" role="checkbox" aria-checked={done} aria-label={task.title} disabled={act.isPending || day > today()} onClick={() => act.mutate(!done)}><Check size={18} strokeWidth={3.4} /></button>
      <div className="grow"><span className="title">{task.title}</span><div className="small faint">{task.note || (task.byTherapist ? 'از درمانگر شما' : 'کار شخصی')}</div></div>
      {path && !done && <Link className="btn sm" to={path}>شروع<ChevronLeft size={16} /></Link>}
      {onRemove && !task.byTherapist && <button className="icon-btn" aria-label={`حذف ${task.title}`} onClick={onRemove}><Trash2 size={17} /></button>}
    </div>
  );
}

export function Tasks() {
  useTitle('برنامه');
  const [day, setDay] = useState(today());
  const [form, setForm] = useState<'task' | 'goal' | null>(null);
  const [removing, setRemoving] = useState<Task | null>(null);
  const from = addDays(today(), -6);
  const q = useApi<Task[]>(`/patient/tasks?from=${from}&to=${addDays(today(), 7)}`);
  const goals = useApi<Goal[]>('/patient/goals');
  const programs = useApi<AssignedProgram[]>('/patient/programs');
  const close = () => setForm(null);
  const addTask = useAct((t: TaskDraft) => api.post('/patient/tasks', t), { done: 'به برنامه اضافه شد.', onDone: close });
  const addGoal = useAct((g: GoalDraft) => api.post('/patient/goals', g), { done: 'هدف تازه ثبت شد.', onDone: close });
  const remove = useAct((id: string) => api.del(`/patient/tasks/${id}`), { done: 'از برنامه حذف شد.', onDone: () => setRemoving(null) });
  const archive = useAct((id: string) => api.patch(`/patient/goals/${id}`, { archived: true }), { done: 'هدف بایگانی شد.' });
  return (
    <div className="page">
      <Hero view={{ hour: 'dawn', fx: ['path', 'clouds', 'birds'], seed: 13 }} title="برنامه" text="تمرین‌هایی که درمانگر داده، در کنار کارهایی که خودتان انتخاب کرده‌اید."><button className="btn gold" onClick={() => setForm('task')}><Plus size={18} />کار تازه</button></Hero>
      <div className="cols">
        <section className="card">
          <Load q={q}>{(tasks) => {
            const on = (d: Day) => tasks.filter((t) => isDue(t, d, t.doneDays)).map((t) => ({ ...t, done: t.doneDays.includes(d) }));
            const list = on(day);
            return (
              <>
                <div className="days-row" style={{ marginBottom: 20 }} role="group" aria-label="روز">{dayRange(from, today()).map((d) => { const l = on(d); const all = l.length > 0 && l.every((t) => t.done); return <button key={d} className={cx('day tap', d === day && 'sel')} aria-pressed={d === day} aria-label={`${WEEKDAYS[weekdayOf(d)]} ${fmtDayMonth(d)}`} onClick={() => setDay(d)}><small>{WEEKDAYS_SHORT[weekdayOf(d)]}</small><b>{fa(toJalali(d).d)}</b><small aria-hidden="true">{l.length === 0 ? '–' : all ? '✓' : `${fa(l.filter((t) => t.done).length)}/${fa(l.length)}`}</small></button>; })}</div>
                <h2>{fmtRelativeDay(day)}</h2>
                {list.length ? list.map((t) => <TaskRow key={t.id} task={t} day={day} onRemove={() => setRemoving(t)} />) : <Empty title="کاری برای این روز نیست" />}
              </>
            );
          }}</Load>
        </section>
        <div className="stack lg">
          <section className="card"><header><h2>هدف‌ها</h2><button className="btn sm" onClick={() => setForm('goal')}><Plus size={16} />هدف تازه</button></header>
            <Load q={goals}>{(list) => list.length ? <div className="stack">{list.map((g) => g.status === 'active' ? <GoalRow key={g.id} goal={g} /> : <div key={g.id} className="row between"><span className="chip teal"><Check size={14} />{g.title}</span><button className="btn quiet sm" onClick={() => archive.mutate(g.id)}>بایگانی</button></div>)}</div> : <p className="muted">هدفی ثبت نشده است.</p>}</Load>
          </section>
          <section className="card"><header><h2>برنامه‌های درمانی</h2></header>
            <Load q={programs}>{(list) => list.length ? <div className="stack lg">{list.map((p) => <ProgramProgress key={p.id} p={p} />)}</div> : <p className="muted">وقتی درمانگر برنامه‌ای برایتان بچیند، اینجا می‌بینید.</p>}</Load>
          </section>
        </div>
      </div>
      {form === 'task' && <Modal title="کار تازه" onClose={close}><TaskForm initialKind="custom" action="افزودن به برنامه" busy={addTask.isPending} onSubmit={addTask.mutate} /></Modal>}
      {form === 'goal' && <Modal title="هدف تازه" onClose={close}><GoalForm busy={addGoal.isPending} onSubmit={addGoal.mutate} /></Modal>}
      {removing && <Confirm title="حذف کار" text={`«${removing.title}» (${describeSchedule(removing)}) از امروز به بعد نمایش داده نمی‌شود. سابقه‌ی روزهای گذشته می‌ماند.`} action="حذف" busy={remove.isPending} onConfirm={() => remove.mutate(removing.id)} onClose={() => setRemoving(null)} />}
    </div>
  );
}
export function ProgramProgress({ p, children }: { p: AssignedProgram; children?: ReactNode }) {
  const weeks = Math.ceil((diffDays(p.endDay, p.startDay) + 1) / 7);
  const week = Math.min(weeks, Math.max(1, Math.floor(diffDays(today(), p.startDay) / 7) + 1));
  const state = p.status === 'stopped' ? 'متوقف شده' : p.endDay < today() ? 'پایان یافته' : p.startDay > today() ? `شروع از ${fmtDate(p.startDay)}` : `هفته‌ی ${fa(week)} از ${fa(weeks)}`;
  return (
    <div className="stack sm"><div className="row between"><b>{p.title}</b><span className="chip">{state}</span></div><p className="small muted">{p.summary}</p>
      {p.due > 0 && <><div className="meter"><i style={{ width: `${(p.done / p.due) * 100}%` }} /></div><span className="small faint">{fmtPercent(p.done / p.due)} تمرین‌ها تا امروز انجام شده</span></>}{children}</div>
  );
}
