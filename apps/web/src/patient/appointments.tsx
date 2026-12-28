import { type Appointment, BOOKING_HORIZON_DAYS, addDays, CHANGE_HOURS, type Day, dayOf, fa, fmtDate, fmtTime, fmtWeekdayDate, type TherapistCard, today, toJalali, MONTHS } from '@mindset/shared';
import { CalendarPlus, MapPin, Video } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { Hero } from '../ui/hero.tsx';
import { Avatar, Confirm, cx, Empty, Field, JalaliMonth, Load, Modal, Name, Segmented, Tabs } from '../ui/kit.tsx';

export const STATUS = { scheduled: 'پیش رو', completed: 'برگزار شد', cancelled: 'لغو شد', no_show: 'حاضر نشدید' } as const;
const MODES: ['online' | 'in_person', string][] = [['online', 'آنلاین'], ['in_person', 'حضوری']];

export function DateBox({ at }: { at: string }) {
  const j = toJalali(dayOf(at));
  return <div className={cx('datebox', new Date(at) < new Date() && 'past')}><b>{fa(j.d)}</b>{MONTHS[j.m - 1]}</div>;
}
export function Appointments() {
  useTitle('نوبت‌ها');
  const [tab, setTab] = useState<'next' | 'past' | 'team'>('next');
  const [booking, setBooking] = useState<{ therapistId?: string; move?: Appointment } | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const q = useApi<Appointment[]>('/patient/appointments');
  const team = useApi<TherapistCard[]>('/therapists');
  const cancel = useAct((id: string) => api.post(`/patient/appointments/${id}/cancel`), { done: 'نوبت لغو شد.', onDone: () => setCancelling(null) });
  const upcoming = (a: Appointment) => a.status === 'scheduled' && new Date(a.endsAt) > new Date();
  return (
    <div className="page">
      <Hero view={{ hour: 'sun', fx: ['kiosk', 'pool', 'clouds'], seed: 19 }} title="نوبت‌ها" text={`تا ${fa(CHANGE_HOURS)} ساعت پیش از جلسه می‌توانید نوبت را جابه‌جا یا لغو کنید.`}><button className="btn gold" onClick={() => setBooking({})}><CalendarPlus size={18} />نوبت تازه</button></Hero>
      <Tabs value={tab} onChange={setTab} items={{ next: 'پیش رو', past: 'جلسه‌های گذشته', team: 'درمانگران' }} />
      {tab === 'team' ? <Load q={team}>{(list) => <div className="tiles one">{list.map((t) => <article key={t.id} className="card stack"><div className="row"><Avatar name={t.name} size={56} /><div><h3><Name>{t.name}</Name></h3><span className="small muted">{t.title}</span></div></div><p className="small">{t.bio}</p><div className="chips">{t.specialties.map((s) => <span key={s} className="chip">{s}</span>)}</div><p className="small faint">جلسه‌ی {fa(t.sessionMinutes)} دقیقه‌ای{t.years > 0 ? `، ${fa(t.years)} سال تجربه` : ''}</p><button className="btn" disabled={!t.accepting} onClick={() => setBooking({ therapistId: t.id })}>{t.accepting ? 'دیدن زمان‌های خالی' : 'فعلاً نوبت نمی‌دهد'}</button></article>)}</div>}</Load> : (
        <Load q={q}>{(all) => {
          const list = tab === 'next' ? all.filter(upcoming).reverse() : all.filter((a) => !upcoming(a));
          if (!list.length) return <Empty icon={<CalendarPlus size={32} />} title={tab === 'next' ? 'نوبتی پیش رو ندارید' : 'هنوز جلسه‌ای ثبت نشده'}>{tab === 'next' && <button className="btn" onClick={() => setBooking({})}>گرفتن نوبت</button>}</Empty>;
          return <section className="card">{list.map((a) => {
            const locked = new Date(a.startsAt).getTime() - Date.now() < CHANGE_HOURS * 3_600_000;
            return (
              <div key={a.id} className="appt"><DateBox at={a.startsAt} />
                <div className="grow" style={{ minWidth: 190 }}><b>{fmtWeekdayDate(dayOf(a.startsAt))}، ساعت {fmtTime(a.startsAt)}</b><div className="small muted row" style={{ gap: 6 }}>{a.mode === 'online' ? <Video size={15} /> : <MapPin size={15} />}{a.mode === 'online' ? 'آنلاین' : 'حضوری'} با <Name>{a.therapistName}</Name></div>{a.topic && <div className="small muted">موضوع: {a.topic}</div>}{a.summary && <p className="notice pre" style={{ marginTop: 8, display: 'block' }}><b>خلاصه‌ی درمانگر: </b>{a.summary}</p>}</div>
                {tab === 'past' ? <span className={cx('chip', a.status === 'completed' ? 'teal' : a.status !== 'scheduled' && 'rose')}>{a.status === 'scheduled' ? 'گذشته' : STATUS[a.status]}</span> : <div className="row wrap" style={{ gap: 8 }}>{a.roomUrl && <a className="btn primary sm" href={a.roomUrl} target="_blank" rel="noreferrer">ورود به جلسه</a>}{locked ? <span className="small faint">برای تغییر با درمانگر تماس بگیرید</span> : <><button className="btn sm" onClick={() => setBooking({ move: a })}>جابه‌جایی</button><button className="btn sm danger" onClick={() => setCancelling(a)}>لغو</button></>}</div>}
              </div>
            );
          })}</section>;
        }}</Load>
      )}
      {booking && <Load q={team}>{(list) => <Booking therapists={list} {...booking} onClose={() => setBooking(null)} onDone={() => { setBooking(null); setTab('next'); }} />}</Load>}
      {cancelling && <Confirm title="لغو نوبت" text={`نوبت ${fmtWeekdayDate(dayOf(cancelling.startsAt))}، ساعت ${fmtTime(cancelling.startsAt)} لغو شود؟`} action="لغو نوبت" busy={cancel.isPending} onConfirm={() => cancel.mutate(cancelling.id)} onClose={() => setCancelling(null)} />}
    </div>
  );
}

function Booking({ therapists, therapistId, move, onClose, onDone }: { therapists: TherapistCard[]; therapistId?: string; move?: Appointment; onClose: () => void; onDone: () => void }) {
  const [who, setWho] = useState(move?.therapistId ?? therapistId ?? (therapists.filter((t) => t.accepting).length === 1 ? therapists.find((t) => t.accepting)!.id : null));
  const [day, setDay] = useState<Day | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [mode, setMode] = useState<'online' | 'in_person'>('online');
  const [topic, setTopic] = useState('');
  const [grant, setGrant] = useState(true);
  const [month, setMonth] = useState(() => toJalali(today()));
  const slots = useApi<string[]>(who ? `/therapists/${who}/slots` : null);
  const access = useApi<{ therapistId: string; granted: boolean }[]>('/patient/access');
  const known = access.data?.find((a) => a.therapistId === who)?.granted ?? true;
  const save = useAct(() => (move ? api.post(`/patient/appointments/${move.id}/reschedule`, { startsAt: slot }) : api.post('/patient/appointments', { therapistId: who, startsAt: slot, mode, topic, grantAccess: !known && grant })), { done: move ? 'زمان نوبت تغییر کرد.' : 'نوبت شما ثبت شد.', onDone });
  const therapist = therapists.find((t) => t.id === who);
  const days = new Map<Day, string[]>();
  for (const s of slots.data ?? []) days.set(dayOf(s), [...(days.get(dayOf(s)) ?? []), s]);
  return (
    <Modal wide title={move ? 'جابه‌جایی نوبت' : 'نوبت تازه'} onClose={onClose}>
      {!therapist ? <div className="stack">{therapists.filter((t) => t.accepting).map((t) => <button key={t.id} className="pick" onClick={() => setWho(t.id)}><Avatar name={t.name} size={48} /><span><b><Name>{t.name}</Name></b><span className="small muted" style={{ display: 'block' }}>{t.title}</span><span className="small faint">{t.specialties.join('، ')}</span></span></button>)}</div> : (
        <div className="stack lg">
          <div className="row"><Avatar name={therapist.name} /><div className="grow"><b><Name>{therapist.name}</Name></b><div className="small muted">جلسه‌ی {fa(therapist.sessionMinutes)} دقیقه‌ای{move ? `، نوبت فعلی: ${fmtWeekdayDate(dayOf(move.startsAt))}، ${fmtTime(move.startsAt)}` : ''}</div></div>{!move && therapists.length > 1 && <button className="btn quiet sm" onClick={() => { setWho(null); setDay(null); setSlot(null); }}>تغییر درمانگر</button>}</div>
          <Load q={slots}>{(all) => all.length === 0 ? <Empty title="زمان خالی پیدا نشد" text={`در ${fa(BOOKING_HORIZON_DAYS)} روز آینده زمانی باز نیست. بعداً دوباره سر بزنید یا درمانگر دیگری انتخاب کنید.`} /> : (
            <div className="cols" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))' }}>
              <JalaliMonth month={month} onMonth={(m) => setMonth({ ...m, d: 1 })} min={today()} max={addDays(today(), BOOKING_HORIZON_DAYS)} day={(d, n) => <button className={cx('day', days.has(d) && 'open', d === day && 'sel', d === today() && 'today')} disabled={!days.has(d)} aria-pressed={d === day} aria-label={`${fmtDate(d)}${days.has(d) ? `، ${fa(days.get(d)!.length)} زمان خالی` : '، بدون زمان خالی'}`} onClick={() => { setDay(d); setSlot(null); }}>{fa(n)}</button>} />
              <div className="stack">{day ? <><h3>{fmtWeekdayDate(day)}</h3><div className="slots">{(days.get(day) ?? []).map((s) => <button key={s} aria-pressed={s === slot} onClick={() => setSlot(s)}>{fmtTime(s)}</button>)}</div></> : <p className="muted">یکی از روزهای رنگی را انتخاب کنید.</p>}</div>
            </div>
          )}</Load>
          {slot && (
            <div className="form">
              {!move && <><div className="row wrap"><b>نوع جلسه</b><Segmented label="نوع جلسه" value={mode} onChange={setMode} items={MODES} /></div><Field label="موضوع (اختیاری)"><input className="input" maxLength={500} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="دوست دارید درباره‌ی چه چیزی حرف بزنید؟" /></Field>{!known && <label className="check"><input type="checkbox" checked={grant} onChange={(e) => setGrant(e.target.checked)} /><span>این درمانگر بتواند ثبت حال و تمرین‌هایم را ببیند<span className="small muted" style={{ display: 'block' }}>بعداً از تنظیمات قابل تغییر است.</span></span></label>}</>}
              <button className="btn primary" disabled={save.isPending} onClick={() => save.mutate()}>{move ? 'ثبت زمان تازه' : 'ثبت نوبت'}: {fmtWeekdayDate(dayOf(slot))}، {fmtTime(slot)}</button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
