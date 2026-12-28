import { type Day, fa, fmtDate, fmtMinutes, fromJalali, MONTHS, monthLength, shiftMonth, today, toJalali, toLatinDigits, weekdayOf, WEEKDAYS_SHORT } from '@mindset/shared';
import { CalendarDays, ChevronLeft, ChevronRight, Eye, EyeOff, X } from 'lucide-react';
import { type InputHTMLAttributes, type ReactNode, useEffect, useRef, useState } from 'react';
import type { ApiFailure } from '../lib/api.ts';

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');

/** Isolates a name such as Dr. Abdi, so punctuation around it stays in place in Persian text. */
export const Name = ({ children }: { children: string }) => <bdi>{children}</bdi>;

const PIGMENTS = [['#2b3aa0', '#fff'], ['#0f7f76', '#fff'], ['#ffc24b', '#3a2400'], ['#c8324f', '#fff'], ['#8fd6e0', '#0d3b52'], ['#f9b4bb', '#6b1230'], ['#7a4bb0', '#fff']] as const;
export function Avatar({ name, size = 42 }: { name: string; size?: number }) {
  const [bg, ink] = PIGMENTS[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) % PIGMENTS.length]!;
  const parts = name.replace(/^Dr\.\s*/, '').split(' ');
  const text = /[A-Za-z]/.test(name) ? parts[0]![0] : parts.slice(0, 2).map((p) => p[0]).join('\u200c');
  return <span className="avatar" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.36, background: bg, color: ink }}>{text}</span>;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current!.showModal();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);
  return (
    <dialog ref={ref} className={cx(wide && 'wide')} aria-label={title} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="بستن"><X size={20} /></button></div>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
export function Confirm({ title, text, action, onConfirm, onClose, busy }: { title: string; text: string; action: string; onConfirm: () => void; onClose: () => void; busy?: boolean }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{text}</p>
      <div className="row" style={{ marginTop: 22 }}><button className="btn danger" disabled={busy} onClick={onConfirm}>{action}</button><button className="btn quiet" onClick={onClose}>انصراف</button></div>
    </Modal>
  );
}

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <span className="hint">{hint}</span>}</label>
);
export function Password(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'block' }}>
      <input {...props} className="input" type={show ? 'text' : 'password'} style={{ paddingLeft: 52 }} />
      <button type="button" className="icon-btn" style={{ position: 'absolute', left: 4, top: 2 }} onClick={() => setShow(!show)} aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </span>
  );
}
/** A number box that shows Persian digits and accepts either kind. Empty is null. */
export function NumberInput({ value, onChange, max = 9999, ...rest }: { value: number | null; onChange: (v: number | null) => void; max?: number } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'max'>) {
  return <input {...rest} className="input" inputMode="numeric" value={value === null ? '' : fa(value)} onChange={(e) => { const d = toLatinDigits(e.target.value).replace(/\D/g, ''); onChange(d === '' ? null : Math.min(max, Number(d))); }} />;
}
export function TimeSelect({ value, onChange, label, step = 30, to = 1410 }: { value: number; onChange: (m: number) => void; label: string; step?: number; to?: number }) {
  const options = Array.from({ length: Math.floor(to / step) + 1 }, (_, i) => i * step);
  if (!options.includes(value)) options.push(value);
  return <select className="input" aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>{options.sort((a, b) => a - b).map((m) => <option key={m} value={m}>{fmtMinutes(m)}</option>)}</select>;
}
export const Switch = ({ label, checked, onChange, hint }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: string }) => (
  <label className="switch"><span><span>{label}</span>{hint && <span className="small faint" style={{ display: 'block' }}>{hint}</span>}</span><input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /></label>
);
export function Scale({ label, value, onChange, labels }: { label: string; value: number | null; onChange: (v: number) => void; labels: readonly string[] }) {
  return (
    <div className="scale" role="radiogroup" aria-label={label}>
      <b>{label}</b>
      <div className="dots">{labels.map((l, i) => <button type="button" key={l} role="radio" aria-checked={value === i + 1} onClick={() => onChange(i + 1)}>{l}</button>)}</div>
    </div>
  );
}
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: Record<T, string> }) {
  return <div className="tabs" role="tablist">{(Object.keys(items) as T[]).map((k) => <button key={k} role="tab" aria-selected={k === value} onClick={() => onChange(k)}>{items[k]}</button>)}</div>;
}
export function Segmented<T extends string | number>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return <div className="segmented" role="group" aria-label={label}>{items.map(([k, text]) => <button type="button" key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{text}</button>)}</div>;
}
export const Empty = ({ icon, title, text, children }: { icon?: ReactNode; title: string; text?: string; children?: ReactNode }) => (
  <div className="empty">{icon}<h3>{title}</h3>{text && <p>{text}</p>}{children}</div>
);

/** Shows a spinner, a retry, or the content, for one query. */
export function Load<T>({ q, children }: { q: { data: T | undefined; error: ApiFailure | null; refetch: () => unknown }; children: (data: T) => ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.error) return <Empty title="این بخش باز نشد" text={q.error.message}><button className="btn" onClick={() => q.refetch()}>تلاش دوباره</button></Empty>;
  return <div className="spinner" role="status" aria-label="در حال بارگذاری" />;
}

export function JalaliMonth({ month, onMonth, day, min, max }: { month: { y: number; m: number }; onMonth: (m: { y: number; m: number }) => void; day: (d: Day, n: number) => ReactNode; min?: Day; max?: Day }) {
  const first = fromJalali({ ...month, d: 1 });
  const length = monthLength(month.y, month.m);
  const last = fromJalali({ ...month, d: length });
  return (
    <div className="month">
      <div className="month-head">
        <button type="button" className="icon-btn" aria-label="ماه قبل" disabled={!!min && first <= min} onClick={() => onMonth(shiftMonth(month, -1))}><ChevronRight size={20} /></button>
        <h3>{MONTHS[month.m - 1]} {fa(month.y)}</h3>
        <button type="button" className="icon-btn" aria-label="ماه بعد" disabled={!!max && last >= max} onClick={() => onMonth(shiftMonth(month, 1))}><ChevronLeft size={20} /></button>
      </div>
      <div className="month-grid">
        {WEEKDAYS_SHORT.map((w) => <span key={w} className="wd" aria-hidden="true">{w}</span>)}
        {Array.from({ length: weekdayOf(first) }, (_, i) => <span key={`e${i}`} />)}
        {Array.from({ length }, (_, i) => { const d = fromJalali({ ...month, d: i + 1 }); return <div key={d}>{day(d, i + 1)}</div>; })}
      </div>
    </div>
  );
}
export function DateInput({ value, onChange, min, max, label, placeholder = 'انتخاب تاریخ' }: { value: Day | null; onChange: (d: Day) => void; min?: Day; max?: Day; label: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => toJalali(value ?? min ?? today()));
  return (
    <div className="field"><span>{label}</span>
      <button type="button" className="input row between" aria-label={`${label}: ${value ? fmtDate(value) : placeholder}`} aria-expanded={open} onClick={() => { setMonth(toJalali(value ?? min ?? today())); setOpen(!open); }}>
        <span className={value ? '' : 'faint'}>{value ? fmtDate(value) : placeholder}</span><CalendarDays size={18} className="faint" />
      </button>
      {open && (
        <div className="card" style={{ padding: 12, borderRadius: 18 }}>
          <JalaliMonth month={month} onMonth={(m) => setMonth({ ...m, d: 1 })} min={min} max={max}
            day={(d, n) => <button type="button" className={cx('day tap', d === value && 'sel', d === today() && 'today')} disabled={(!!min && d < min) || (!!max && d > max)} aria-label={fmtDate(d)} onClick={() => { onChange(d); setOpen(false); }}>{fa(n)}</button>} />
        </div>
      )}
    </div>
  );
}
