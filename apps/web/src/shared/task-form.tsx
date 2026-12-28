import { AUDIO_TRACKS, type Day, EXERCISES, findItem, type Frequency, GAMES, ITEM_KINDS, type ItemKind, KIND_LABELS, today, WEEKDAYS } from '@mindset/shared';
import { type FormEvent, useState } from 'react';
import { cx, DateInput, Field, NumberInput, Segmented } from '../ui/kit.tsx';

export const FREQUENCIES: [Frequency, string][] = [['once', 'یک بار'], ['daily', 'هر روز'], ['weekly', 'روزهای هفته']];
export const WeekdayPicker = ({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) => (
  <div className="chips" role="group" aria-label="روزهای هفته">{WEEKDAYS.map((w, i) => <button type="button" key={w} className={cx('chip', value.includes(i) && 'on')} aria-pressed={value.includes(i)} onClick={() => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i].sort())}>{w}</button>)}</div>
);
const LIBRARY: Partial<Record<ItemKind, { id: string; title: string }[]>> = { exercise: EXERCISES, game: GAMES, audio: AUDIO_TRACKS };
export function ItemPicker({ kind, refId, onPick }: { kind: ItemKind; refId: string | null; onPick: (kind: ItemKind, refId: string | null, title: string) => void }) {
  const list = LIBRARY[kind];
  const choose = (k: ItemKind, id: string | null) => onPick(k, id, k === 'custom' ? '' : (findItem(k, id)?.title ?? ''));
  return (
    <div className="two">
      <Field label="نوع"><select className="input" value={kind} onChange={(e) => { const k = e.target.value as ItemKind; choose(k, LIBRARY[k]?.[0]?.id ?? null); }}>{ITEM_KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}</select></Field>
      {list && <Field label="از کتابخانه"><select className="input" value={refId ?? ''} onChange={(e) => choose(kind, e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>}
    </div>
  );
}

export interface TaskDraft { title: string; note: string; kind: ItemKind; refId: string | null; frequency: Frequency; weekdays: number[]; startDay: Day; endDay: Day | null }
export function TaskForm({ onSubmit, busy, action, initialKind }: { onSubmit: (t: TaskDraft) => void; busy: boolean; action: string; initialKind: 'custom' | 'exercise' }) {
  const [t, setT] = useState<TaskDraft>(() => ({ title: initialKind === 'exercise' ? EXERCISES[0]!.title : '', note: '', kind: initialKind, refId: initialKind === 'exercise' ? EXERCISES[0]!.id : null, frequency: 'daily', weekdays: [], startDay: today(), endDay: null }));
  const set = (p: Partial<TaskDraft>) => setT({ ...t, ...p });
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(t); };
  return (
    <form className="form" onSubmit={submit}>
      <ItemPicker kind={t.kind} refId={t.refId} onPick={(kind, refId, title) => set({ kind, refId, title })} />
      <Field label="عنوان"><input className="input" required maxLength={120} value={t.title} onChange={(e) => set({ title: e.target.value })} placeholder="مثلاً پیاده‌روی کوتاه" /></Field>
      <Field label="توضیح (اختیاری)"><input className="input" maxLength={500} value={t.note} onChange={(e) => set({ note: e.target.value })} /></Field>
      <div className="stack sm"><b style={{ fontWeight: 600, fontSize: 14 }}>تکرار</b><div><Segmented label="تکرار" value={t.frequency} onChange={(frequency) => set({ frequency })} items={FREQUENCIES} /></div>{t.frequency === 'weekly' && <WeekdayPicker value={t.weekdays} onChange={(weekdays) => set({ weekdays })} />}</div>
      <div className="two"><DateInput label="شروع" value={t.startDay} min={today()} onChange={(startDay) => set({ startDay, endDay: t.endDay && t.endDay < startDay ? null : t.endDay })} />{t.frequency !== 'once' && <DateInput label="پایان (اختیاری)" placeholder="بدون پایان" value={t.endDay} min={t.startDay} onChange={(endDay) => set({ endDay })} />}</div>
      <button className="btn primary" disabled={busy || !t.title.trim() || (t.frequency === 'weekly' && !t.weekdays.length)}>{action}</button>
    </form>
  );
}

export interface GoalDraft { title: string; detail: string; target: number; unit: string; dueDay: Day | null }
export function GoalForm({ onSubmit, busy }: { onSubmit: (g: GoalDraft) => void; busy: boolean }) {
  const [g, setG] = useState({ title: '', detail: '', target: 10 as number | null, unit: 'روز', dueDay: null as Day | null });
  const set = (p: Partial<typeof g>) => setG({ ...g, ...p });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSubmit({ ...g, target: g.target ?? 1 }); }}>
      <Field label="هدف"><input className="input" required maxLength={120} value={g.title} onChange={(e) => set({ title: e.target.value })} placeholder="مثلاً خواب پیش از نیمه‌شب" /></Field>
      <Field label="توضیح (اختیاری)"><input className="input" maxLength={500} value={g.detail} onChange={(e) => set({ detail: e.target.value })} /></Field>
      <div className="two"><Field label="چند بار؟"><NumberInput required value={g.target} max={1000} onChange={(target) => set({ target })} /></Field><Field label="واحد"><input className="input" maxLength={20} value={g.unit} onChange={(e) => set({ unit: e.target.value })} /></Field></div>
      <DateInput label="تا چه تاریخی؟ (اختیاری)" value={g.dueDay} min={today()} onChange={(dueDay) => set({ dueDay })} />
      <button className="btn primary" disabled={busy || !g.title.trim() || !g.target}>افزودن هدف</button>
    </form>
  );
}
export function describeSchedule(t: { frequency: Frequency; weekdays: number[] }): string {
  if (t.frequency === 'daily') return 'هر روز';
  if (t.frequency === 'once') return 'یک بار';
  return t.weekdays.map((w) => WEEKDAYS[w]).join('، ');
}
