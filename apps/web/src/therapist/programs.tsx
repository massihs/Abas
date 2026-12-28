import { EXERCISES, fa, KIND_LABELS, type Program, type ProgramItem } from '@mindset/shared';
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { describeSchedule, FREQUENCIES, ItemPicker, WeekdayPicker } from '../shared/task-form.tsx';
import { Hero } from '../ui/hero.tsx';
import { Confirm, Empty, Field, Load, Modal, Segmented } from '../ui/kit.tsx';

type Draft = Omit<Program, 'id' | 'activeCount'> & { id?: string };
const newItem = (weeks: number): ProgramItem => ({ kind: 'exercise', refId: EXERCISES[0]!.id, title: EXERCISES[0]!.title, note: '', frequency: 'daily', weekdays: [], fromWeek: 1, toWeek: weeks });

export function Programs() {
  useTitle('برنامه‌ها');
  const q = useApi<Program[]>('/therapist/programs');
  const [editing, setEditing] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<Program | null>(null);
  const remove = useAct((id: string) => api.del(`/therapist/programs/${id}`), { done: 'برنامه حذف شد.', onDone: () => setRemoving(null) });
  const create = () => setEditing({ title: '', summary: '', weeks: 4, items: [newItem(4)] });
  return (
    <div className="page">
      <Hero size="slim" view={{ hour: 'dawn', fx: ['path', 'clouds'], seed: 13 }} title="برنامه‌های درمانی" text="یک بار بسازید و از پرونده‌ی هر مراجع شروعش کنید. ویرایش برنامه روی کسانی که آن را شروع کرده‌اند اثری ندارد."><button className="btn gold" onClick={create}><Plus size={18} />برنامه‌ی تازه</button></Hero>
      <Load q={q}>{(list) => list.length ? <div className="tiles one" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 440px), 1fr))' }}>{list.map((p) => (
        <article key={p.id} className="card stack"><div className="row between"><h2>{p.title}</h2><span className="chip teal">{fa(p.weeks)} هفته</span></div><p className="muted small">{p.summary}</p><ul className="plan">{p.items.map((i, k) => <li key={k}><span><b>{i.title}</b><span className="small faint" style={{ display: 'block' }}>{describeSchedule(i)}</span></span><span className="weeks" role="img" aria-label={`هفته‌ی ${fa(i.fromWeek)} تا ${fa(i.toWeek)} از ${fa(p.weeks)}`}>{Array.from({ length: p.weeks }, (_, w) => <i key={w} className={w + 1 >= i.fromWeek && w + 1 <= i.toWeek ? 'on' : undefined} />)}</span></li>)}</ul>
          <div className="row between"><span className="small faint">{p.activeCount ? `${fa(p.activeCount)} مراجع در حال انجام` : 'فعلاً کسی در حال انجام نیست'}</span><span className="row" style={{ gap: 0 }}><button className="icon-btn" aria-label={`نسخه‌برداری از ${p.title}`} onClick={() => setEditing({ ...p, id: undefined, title: `${p.title} (نسخه)` })}><Copy size={17} /></button><button className="icon-btn" aria-label={`ویرایش ${p.title}`} onClick={() => setEditing(p)}><Pencil size={17} /></button><button className="icon-btn" aria-label={`حذف ${p.title}`} onClick={() => setRemoving(p)}><Trash2 size={17} /></button></span></div></article>
      ))}</div> : <Empty title="هنوز برنامه‌ای نساخته‌اید"><button className="btn" onClick={create}>ساخت اولین برنامه</button></Empty>}</Load>
      {editing && <Editor draft={editing} onClose={() => setEditing(null)} />}
      {removing && <Confirm title="حذف برنامه" text={`«${removing.title}» از فهرست برداشته می‌شود. مراجعانی که آن را شروع کرده‌اند ادامه می‌دهند.`} action="حذف" busy={remove.isPending} onConfirm={() => remove.mutate(removing.id)} onClose={() => setRemoving(null)} />}
    </div>
  );
}
function Editor({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const [p, setP] = useState(draft);
  const item = (i: number, x: Partial<ProgramItem>) => setP({ ...p, items: p.items.map((y, k) => (k === i ? { ...y, ...x } : y)) });
  const weeks = (n: number) => setP({ ...p, weeks: n, items: p.items.map((i) => ({ ...i, toWeek: i.toWeek === p.weeks || i.toWeek > n ? n : i.toWeek, fromWeek: Math.min(i.fromWeek, n) })) });
  const body = { title: p.title, summary: p.summary, weeks: p.weeks, items: p.items };
  const save = useAct(() => (p.id ? api.put(`/therapist/programs/${p.id}`, body) : api.post('/therapist/programs', body)), { done: 'برنامه ذخیره شد.', onDone: onClose });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  const week = (value: number, onChange: (n: number) => void, label: string) => <Field label={label}><select className="input" value={value} onChange={(e) => onChange(Number(e.target.value))}>{Array.from({ length: p.weeks }, (_, i) => <option key={i} value={i + 1}>{fa(i + 1)}</option>)}</select></Field>;
  return (
    <Modal wide title={p.id ? 'ویرایش برنامه' : 'برنامه‌ی تازه'} onClose={onClose}><form className="form" onSubmit={submit}>
      <div className="two"><Field label="عنوان"><input className="input" required maxLength={120} value={p.title} onChange={(e) => setP({ ...p, title: e.target.value })} /></Field><Field label="مدت"><select className="input" value={p.weeks} onChange={(e) => weeks(Number(e.target.value))}>{Array.from({ length: 26 }, (_, i) => <option key={i} value={i + 1}>{fa(i + 1)} هفته</option>)}</select></Field></div>
      <Field label="توضیح کوتاه برای مراجع"><input className="input" maxLength={500} value={p.summary} onChange={(e) => setP({ ...p, summary: e.target.value })} /></Field>
      {p.items.map((it, i) => (
        <fieldset key={i} className="card form" style={{ background: 'var(--surface-2)', borderRadius: 20 }}><div className="row between"><b>{KIND_LABELS[it.kind]} {fa(i + 1)}</b>{p.items.length > 1 && <button type="button" className="icon-btn" aria-label="حذف تمرین" onClick={() => setP({ ...p, items: p.items.filter((_, k) => k !== i) })}><Trash2 size={17} /></button>}</div>
          <ItemPicker kind={it.kind} refId={it.refId} onPick={(kind, refId, title) => item(i, { kind, refId, title })} />
          <div className="two"><Field label="عنوان"><input className="input" required maxLength={120} value={it.title} onChange={(e) => item(i, { title: e.target.value })} /></Field><Field label="راهنمایی (اختیاری)"><input className="input" maxLength={500} value={it.note} onChange={(e) => item(i, { note: e.target.value })} /></Field></div>
          <div><Segmented label="تکرار" value={it.frequency} onChange={(frequency) => item(i, { frequency })} items={FREQUENCIES} /></div>{it.frequency === 'weekly' && <WeekdayPicker value={it.weekdays} onChange={(weekdays) => item(i, { weekdays })} />}
          <div className="two">{week(it.fromWeek, (n) => item(i, { fromWeek: n, toWeek: Math.max(n, it.toWeek) }), 'از هفته‌ی')}{week(it.toWeek, (n) => item(i, { toWeek: n, fromWeek: Math.min(n, it.fromWeek) }), 'تا هفته‌ی')}</div></fieldset>
      ))}
      <div className="row between wrap"><button type="button" className="btn" onClick={() => setP({ ...p, items: [...p.items, newItem(p.weeks)] })}><Plus size={18} />تمرین دیگر</button><button className="btn primary" disabled={save.isPending || p.items.some((i) => i.frequency === 'weekly' && !i.weekdays.length)}>ذخیره‌ی برنامه</button></div>
    </form></Modal>
  );
}
