import { dayRange, EMOTIONS, fa, fmtDate, fmtDecimal, fmtPercent, KIND_LABELS, type ReportData, today } from '@mindset/shared';
import { Bars, LineChart } from '../ui/charts.tsx';

const Stat = ({ label, value, prev, unit = '' }: { label: string; value: number | null; prev: number | null; unit?: string }) => {
  const delta = value !== null && prev !== null ? Number((value - prev).toFixed(1)) : null;
  return <div className="stat"><span className="small muted">{label}</span><b>{value === null ? '–' : fmtDecimal(value)}</b><span className="delta">{delta === null ? unit : delta === 0 ? 'بدون تغییر' : `${fmtDecimal(Math.abs(delta))} ${delta > 0 ? 'بیشتر' : 'کمتر'} از دوره‌ی قبل`}</span></div>;
};

/** One period of self-reported data, used on both sides of the app and in print. */
export function ReportView({ data }: { data: ReportData }) {
  const days = dayRange(data.from, data.to < today() ? data.to : today());
  const byDay = new Map(data.moods.map((m) => [m.day, m]));
  const series = (key: 'mood' | 'energy' | 'anxiety' | 'sleepHours') => days.map((day) => ({ day, value: byDay.get(day)?.[key] ?? null }));
  const five = { min: 1, max: 5, ticks: [1, 3, 5] };
  return (
    <div className="stack lg">
      <div className="stats"><Stat label="میانگین حال (از ۵)" value={data.avg.mood} prev={data.prev.mood} /><Stat label="اضطراب (از ۵)" value={data.avg.anxiety} prev={data.prev.anxiety} /><Stat label="انرژی (از ۵)" value={data.avg.energy} prev={data.prev.energy} /><Stat label="خواب (ساعت)" value={data.avg.sleep} prev={data.prev.sleep} /></div>
      {data.insights.length > 0 && <div className="card"><h3>آنچه داده‌ها نشان می‌دهند</h3><ul className="stack sm" style={{ marginTop: 8 }}>{data.insights.map((i) => <li key={i} className="muted">{i}</li>)}</ul></div>}
      {data.moods.length > 0 && (
        <>
          <section className="card"><header><h3>حال روزانه</h3><span className="small faint">{fa(data.loggedDays)} روز ثبت‌شده از {fa(days.length)}</span></header><LineChart label="حال" points={series('mood')} min={1} max={5} ticks={[1, 2, 3, 4, 5]} height={210} /></section>
          <div className="tiles">
            <section className="card"><header><h3>اضطراب</h3></header><LineChart label="اضطراب" points={series('anxiety')} {...five} height={130} /></section>
            <section className="card"><header><h3>انرژی</h3></header><LineChart label="انرژی" points={series('energy')} {...five} height={130} /></section>
            <section className="card"><header><h3>خواب</h3></header><LineChart label="ساعت خواب" points={series('sleepHours')} min={0} max={12} ticks={[0, 6, 12]} height={130} /></section>
          </div>
        </>
      )}
      <div className="tiles">
        {data.emotions.length > 0 && <section className="card"><header><h3>احساس‌های پرتکرار</h3></header><Bars items={data.emotions.map((e) => ({ label: EMOTIONS[e.id], value: e.count, text: `${fa(e.count)} بار` }))} /></section>}
        {data.tasks.items.length > 0 && <section className="card"><header><h3>انجام تمرین‌ها</h3><span className="small muted">{fmtPercent(data.tasks.done / data.tasks.due)}</span></header><Bars max={1} items={data.tasks.items.map((t) => ({ label: t.title, value: t.done / t.due, text: `${fa(t.done)} از ${fa(t.due)}` }))} /></section>}
        {data.activities.length > 0 && <section className="card"><header><h3>زمان فعالیت‌ها</h3></header><Bars items={data.activities.map((a) => ({ label: KIND_LABELS[a.kind], value: a.minutes, text: `${fa(a.minutes)} دقیقه` }))} />{data.sessions > 0 && <p className="small muted" style={{ marginTop: 12 }}>{fa(data.sessions)} جلسه‌ی درمان برگزار شده است.</p>}</section>}
      </div>
      <p className="small faint">بر پایه‌ی خودگزارش‌های {fmtDate(data.from)} تا {fmtDate(data.to)}. این گزارش تشخیص بالینی نیست.</p>
    </div>
  );
}
