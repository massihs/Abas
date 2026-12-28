import { addDays, dayOf, fmtDate, fmtDayMonth, type PatientRow, type ReportData, type SavedReport, today } from '@mindset/shared';
import { ArrowRight, FileText, Plus, Printer } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { ReportView } from '../shared/report.tsx';
import { Hero } from '../ui/hero.tsx';
import { Avatar, DateInput, Empty, Field, Load, Modal, Name, Segmented, Switch } from '../ui/kit.tsx';

export function ReportList({ list, name }: { list: SavedReport[]; name: string }) {
  const [open, setOpen] = useState<SavedReport | null>(null);
  if (open) return (
    <div className="stack lg"><div className="row between wrap no-print"><button className="btn quiet sm" onClick={() => setOpen(null)}><ArrowRight size={17} />همه‌ی گزارش‌ها</button><button className="btn sm" onClick={() => window.print()}><Printer size={17} />چاپ یا ذخیره‌ی فایل</button></div>
      <div><h2>گزارش پیشرفت {name}</h2><p className="muted">{fmtDate(open.from)} تا {fmtDate(open.to)}، تهیه‌شده توسط <Name>{open.therapistName}</Name> در {fmtDate(dayOf(open.createdAt))}</p></div>{open.comment && <p className="notice pre" style={{ display: 'block' }}>{open.comment}</p>}<ReportView data={open.data} /></div>
  );
  if (!list.length) return <Empty icon={<FileText size={32} />} title="هنوز گزارشی نساخته‌اید" text="گزارش، ثبت حال، تمرین‌ها و جلسه‌های یک بازه را یکجا جمع می‌کند." />;
  return <section className="card">{list.map((r) => <button key={r.id} className="track" onClick={() => setOpen(r)}><span className="glyph"><FileText size={20} /></span><span className="grow"><b>{fmtDayMonth(r.from)} تا {fmtDate(r.to)}</b><span className="small muted clip" style={{ display: 'block' }}>{r.comment || 'بدون یادداشت'}</span></span><span className={`chip ${r.shared ? 'teal' : ''}`}>{r.shared ? 'هم‌رسانی‌شده' : 'خصوصی'}</span></button>)}</section>;
}

export function NewReport({ base, onClose }: { base: string; onClose: () => void }) {
  const [span, setSpan] = useState<number>(30);
  const [from, setFrom] = useState(addDays(today(), -29));
  const [to, setTo] = useState(today());
  const [comment, setComment] = useState('');
  const [shared, setShared] = useState(false);
  const preview = useApi<ReportData>(from <= to ? `${base}/report-preview?from=${from}&to=${to}` : null);
  const save = useAct(() => api.post(`${base}/reports`, { from, to, comment, shared }), { done: 'گزارش ذخیره شد.', onDone: onClose });
  return (
    <Modal wide title="گزارش تازه" onClose={onClose}>
      <div className="form">
        <div><Segmented label="بازه" value={span} onChange={(n) => { setSpan(n); if (n) { setTo(today()); setFrom(addDays(today(), -(n - 1))); } }} items={[[7, 'هفتگی'], [30, 'ماهانه'], [90, 'سه‌ماهه'], [0, 'دلخواه']]} /></div>
        {span === 0 && <div className="two"><DateInput label="از" value={from} max={to} onChange={setFrom} /><DateInput label="تا" value={to} min={from} max={today()} onChange={setTo} /></div>}
        <Field label="یادداشت همراه گزارش"><textarea className="input" maxLength={5000} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
        <Switch label="مراجع هم این گزارش و یادداشت را ببیند" checked={shared} onChange={setShared} />
        <button className="btn primary" disabled={save.isPending || !preview.data} onClick={() => save.mutate()}>ذخیره‌ی گزارش</button>
        <h3>پیش‌نمایش</h3><Load q={preview}>{(d) => <ReportView data={d} />}</Load>
      </div>
    </Modal>
  );
}

interface Row { id: string; patientId: string; patientName: string; from: string; to: string; shared: boolean; createdAt: string }
export function Reports() {
  useTitle('گزارش‌ها');
  const q = useApi<Row[]>('/therapist/reports');
  const patients = useApi<PatientRow[]>('/therapist/patients');
  const [step, setStep] = useState<'pick' | string | null>(null);
  return (
    <div className="page">
      <Hero size="slim" view={{ hour: 'day', fx: ['clouds', 'birds', 'path'], seed: 17 }} title="گزارش‌ها" text="گزارش‌های ذخیره‌شده‌ی شما، تازه‌ترین در بالا."><button className="btn gold" onClick={() => setStep('pick')}><Plus size={18} />گزارش تازه</button></Hero>
      <Load q={q}>{(list) => list.length ? <section className="card">{list.map((r) => <Link key={r.id} className="track" to={`/patients/${r.patientId}?tab=reports`}><Avatar name={r.patientName} /><span className="grow"><b>{r.patientName}</b><span className="small muted" style={{ display: 'block' }}>{fmtDayMonth(r.from)} تا {fmtDate(r.to)}</span></span><span className={`chip ${r.shared ? 'teal' : ''}`}>{r.shared ? 'هم‌رسانی‌شده' : 'خصوصی'}</span></Link>)}</section> : <Empty icon={<FileText size={32} />} title="هنوز گزارشی نساخته‌اید" />}</Load>
      {step === 'pick' && <Modal title="گزارش برای چه کسی؟" onClose={() => setStep(null)}><Load q={patients}>{(list) => <div className="stack sm">{list.map((p) => <button key={p.id} className="pick" onClick={() => setStep(p.id)}><Avatar name={p.name} /><b>{p.name}</b></button>)}</div>}</Load></Modal>}
      {step && step !== 'pick' && <NewReport key={step} base={`/therapist/patients/${step}`} onClose={() => setStep(null)} />}
    </div>
  );
}
