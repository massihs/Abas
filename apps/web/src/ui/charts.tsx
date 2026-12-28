import { type Day, fa, fmtDayMonth, fmtNumeric } from '@mindset/shared';
import { type PointerEvent, useLayoutEffect, useRef, useState } from 'react';

/** Keeps «۷ دی» in reading order inside the left-to-right drawing. */
const rtl = (s: string) => `\u2067${s}\u2069`;

export interface Point { day: Day; value: number | null }
interface Props { points: Point[]; min: number; max: number; ticks: number[]; label: string; format?: (v: number) => string; height?: number; color?: string; table?: boolean }

/** One measure over time. Time runs right to left, like the rest of the page. Gaps in the data stay gaps. */
export function LineChart({ points, min, max, ticks, label, format = (v) => fa(Math.round(v * 10) / 10), height = 170, color = 'var(--primary)', table = true }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const pad = { top: 14, bottom: 26, start: Math.max(...ticks.map((t) => format(t).length)) * 6.5 + 14, end: 10 };
  const right = width - pad.start;
  const x = (i: number) => (points.length < 2 ? (right + pad.end) / 2 : right - (i / (points.length - 1)) * (right - pad.end));
  const y = (v: number) => pad.top + (1 - (v - min) / (max - min)) * (height - pad.top - pad.bottom);

  const runs: { i: number; v: number }[][] = [];
  points.forEach((p, i) => {
    if (p.value === null) return;
    const last = runs.at(-1);
    // Bridge up to two missing days; a longer silence should look like one.
    if (last && i - last.at(-1)!.i <= 3) last.push({ i, v: p.value });
    else runs.push([{ i, v: p.value }]);
  });
  const known = points.flatMap((p, i) => (p.value === null ? [] : [i]));
  const every = Math.ceil(points.length / Math.max(2, Math.floor(width / 92)));
  const move = (e: PointerEvent) => {
    if (!known.length) return;
    const px = e.clientX - box.current!.getBoundingClientRect().left;
    setAt(known.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)));
  };
  const step = (by: number) => { if (known.length) setAt(known[Math.min(known.length - 1, Math.max(0, (at === null ? known.length - 1 : known.indexOf(at)) + by))]!); };
  const hot = at === null ? null : points[at];
  return (
    <div>
      <div ref={box} className="chart" role="img" tabIndex={0} aria-label={`نمودار ${label}`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); step(1); } if (e.key === 'ArrowRight') { e.preventDefault(); step(-1); } }}>
        <svg height={height} viewBox={`0 0 ${width} ${height}`} direction="ltr">
          {ticks.map((t) => <g key={t}><line x1={pad.end} x2={right} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={right + 9} y={y(t) + 4} textAnchor="start">{format(t)}</text></g>)}
          {points.map((p, i) => i % every === 0 && <text key={p.day} x={x(i)} y={height - 5} textAnchor={i === 0 ? 'end' : 'middle'}>{rtl(fmtDayMonth(p.day))}</text>)}
          {runs.map((r) => r.length > 1 && <path key={`a${r[0]!.i}`} d={`M${x(r[0]!.i)} ${y(min)} ${r.map((p) => `L${x(p.i)} ${y(p.v)}`).join(' ')} L${x(r.at(-1)!.i)} ${y(min)}Z`} fill={color} opacity=".09" />)}
          {runs.map((r) => <path key={r[0]!.i} d={r.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)} ${y(p.v)}`).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
          {points.map((p, i) => p.value !== null && (points.length <= 14 || runs.some((r) => r.length === 1 && r[0]!.i === i)) && <circle key={p.day} cx={x(i)} cy={y(p.value)} r="4" fill={color} stroke="var(--surface)" strokeWidth="2" />)}
          {hot && hot.value !== null && <g><line x1={x(at!)} x2={x(at!)} y1={pad.top} y2={height - pad.bottom} stroke="var(--ink-3)" strokeDasharray="3 3" /><circle cx={x(at!)} cy={y(hot.value)} r="5.5" fill={color} stroke="var(--surface)" strokeWidth="2" /></g>}
        </svg>
        {hot && hot.value !== null && <div className="tip" style={{ right: Math.min(width - 65, Math.max(65, width - x(at!))), top: Math.max(26, y(hot.value) - 10) }}>{fmtDayMonth(hot.day)}: <b>{format(hot.value)}</b></div>}
      </div>
      {table && (
        <details className="table no-print"><summary>نمایش جدول</summary>
          <div style={{ maxHeight: 240, overflow: 'auto' }}><table><thead><tr><th>تاریخ</th><th>{label}</th></tr></thead>
            <tbody>{points.filter((p) => p.value !== null).map((p) => <tr key={p.day}><td>{fmtNumeric(p.day)}</td><td>{format(p.value!)}</td></tr>)}</tbody></table></div>
        </details>
      )}
    </div>
  );
}

export function Bars({ items, max }: { items: { label: string; value: number; text: string }[]; max?: number }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return <div className="bars">{items.map((i) => <div className="bar" key={i.label} title={`${i.label}: ${i.text}`}><span className="clip">{i.label}</span><span className="rail"><i style={{ width: `${(i.value / top) * 100}%` }} /></span><span className="muted">{i.text}</span></div>)}</div>;
}
export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="faint small">داده‌ی کافی نیست</span>;
  const pts = values.map((v, i) => `${88 - (i / (values.length - 1)) * 84},${24 - ((v - 1) / 4) * 20}`);
  return <svg width="92" height="28" viewBox="0 0 92 28" role="img" aria-label="روند حال دو هفته‌ی اخیر"><polyline points={pts.join(' ')} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={pts.at(-1)!.split(',')[0]} cy={pts.at(-1)!.split(',')[1]} r="3.5" fill="var(--primary)" stroke="var(--surface)" strokeWidth="1.5" /></svg>;
}
