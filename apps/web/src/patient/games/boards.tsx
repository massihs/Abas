import { fa, fmtDuration } from '@mindset/shared';
import { Bird, Cherry, Clover, Droplets, Eraser, Flame, Flower2, Leaf, Lightbulb, Moon } from 'lucide-react';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { useTick } from '../../lib/hooks.tsx';
import { cx } from '../../ui/kit.tsx';
import type { Board } from '../games.tsx';
import { clamp, columns, int, shuffle } from './util.ts';

const SHAPES = [[Bird, 'پرنده'], [Cherry, 'گیلاس'], [Clover, 'شبدر'], [Droplets, 'آب'], [Flame, 'آتش'], [Flower2, 'گل'], [Leaf, 'برگ'], [Moon, 'ماه']] as const;
export const Memory: Board = ({ onEnd }) => {
  const [cards] = useState(() => shuffle([...SHAPES.keys(), ...SHAPES.keys()]));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i)) return;
    const now = [...open, i];
    setOpen(now);
    if (now.length < 2) return;
    setMoves(moves + 1);
    const match = cards[now[0]!] === cards[now[1]!];
    setTimeout(() => {
      setOpen([]);
      if (!match) return;
      const all = [...found, cards[i]!];
      setFound(all);
      if (all.length === SHAPES.length) onEnd({ score: clamp(100 - (moves + 1 - 9) * 4), text: `همه‌ی جفت‌ها در ${fa(moves + 1)} حرکت پیدا شد.` });
    }, match ? 450 : 900);
  };
  return (
    <div className="stack"><div className="hud"><span>حرکت: <b>{fa(moves)}</b></span><span>جفت: <b>{fa(found.length)} از {fa(SHAPES.length)}</b></span></div>
      <div className="board" style={columns(4)}>{cards.map((c, i) => { const done = found.includes(c); const up = done || open.includes(i); const [Icon, name] = SHAPES[c]!; return <button key={i} className={cx('cell', done ? 'found' : up ? 'tile-up' : 'tile-back')} disabled={done} aria-label={up ? name : `کاشی ${fa(i + 1)}`} onClick={() => flip(i)}>{up && <Icon strokeWidth={1.6} />}</button>; })}</div></div>
  );
};

export const Sequence: Board = ({ onEnd }) => {
  const [order, setOrder] = useState(() => [int(0, 8), int(0, 8), int(0, 8)]);
  const [lit, setLit] = useState<number | null>(null);
  const [turn, setTurn] = useState(false);
  const [at, setAt] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  useEffect(() => {
    setTurn(false); setAt(0);
    const timers = order.flatMap((cell, i) => [setTimeout(() => setLit(cell), 700 + i * 700), setTimeout(() => setLit(null), 700 + i * 700 + 460)]);
    timers.push(setTimeout(() => setTurn(true), 700 + order.length * 700));
    return () => timers.forEach(clearTimeout);
  }, [order]);
  const press = (i: number) => {
    if (!turn) return;
    if (i !== order[at]) {
      setTurn(false); setWrong(i);
      const length = order.length - 1;
      setTimeout(() => onEnd({ score: length < 3 ? 10 : clamp(length * 10), text: length < 3 ? 'شروع خوبی بود؛ دفعه‌ی بعد آهسته‌تر نگاه کنید.' : `ترتیب ${fa(length)} چراغ را به خاطر سپردید.` }), 900);
      return;
    }
    setLit(i); setTimeout(() => setLit(null), 180);
    if (at + 1 < order.length) return setAt(at + 1);
    setTurn(false);
    if (order.length === 12) return onEnd({ score: 100, text: 'ترتیب ۱۲ چراغ را کامل به خاطر سپردید.' });
    setTimeout(() => setOrder([...order, int(0, 8)]), 500);
  };
  return <div className="stack"><div className="hud" role="status"><span>{turn ? 'نوبت شماست' : 'نگاه کنید…'}</span><span>چراغ‌ها: <b>{fa(order.length)}</b></span></div><div className="board" style={{ ...columns(3), maxWidth: 360 }}>{Array.from({ length: 9 }, (_, i) => <button key={i} className={cx('cell', lit === i && 'lit', wrong === i && 'wrong')} aria-label={`چراغ ${fa(i + 1)}${lit === i ? '، روشن' : ''}`} aria-disabled={!turn} onClick={() => press(i)} />)}</div></div>;
};

export const Schulte: Board = ({ onEnd }) => {
  const [cells] = useState(() => shuffle(Array.from({ length: 25 }, (_, i) => i + 1)));
  const [next, setNext] = useState(1);
  const [miss, setMiss] = useState<number | null>(null);
  const [errors, setErrors] = useState(0);
  const start = useRef(Date.now());
  useTick(500);
  const seconds = (Date.now() - start.current) / 1000;
  const press = (n: number) => {
    if (n !== next) { setMiss(n); setErrors(errors + 1); setTimeout(() => setMiss(null), 300); return; }
    if (n === 25) onEnd({ score: clamp(115 - seconds * 1.1 - errors * 2), text: `جدول در ${fmtDuration(seconds)} کامل شد.` });
    else setNext(n + 1);
  };
  return <div className="stack"><div className="hud"><span>عدد بعدی: <b>{fa(next)}</b></span><span>زمان: <b>{fmtDuration(seconds)}</b></span></div><div className="board" style={columns(5)}>{cells.map((n) => <button key={n} className={cx('cell', n < next && 'found', miss === n && 'wrong')} onClick={() => press(n)}>{fa(n)}</button>)}</div></div>;
};

const COLORS = [['سرخ', '#c8374a'], ['سبز', '#2f8a4e'], ['آبی', '#2b6cc4'], ['نارنجی', '#d97a16']] as const;
const stroopCard = (last?: string): { word: number; ink: number } => {
  const word = int(0, 3);
  const ink = Math.random() < 0.3 ? word : int(0, 3);
  return `${word}${ink}` === last ? stroopCard(last) : { word, ink };
};
const STROOP_SECONDS = 45;
export const Stroop: Board = ({ onEnd }) => {
  const [card, setCard] = useState(() => stroopCard());
  const [right, setRight] = useState(0);
  const [total, setTotal] = useState(0);
  const start = useRef(Date.now());
  useTick(250);
  const left = Math.max(0, STROOP_SECONDS - (Date.now() - start.current) / 1000);
  const over = left === 0;
  useEffect(() => { if (over) onEnd({ score: total ? clamp((right / total) * 60 + Math.min(40, right * 1.4)) : 5, text: `${fa(right)} پاسخ درست از ${fa(total)} کارت.` }); }, [over]); // eslint-disable-line
  const answer = (i: number) => { setTotal(total + 1); if (i === card.ink) setRight(right + 1); setCard(stroopCard(`${card.word}${card.ink}`)); };
  return (
    <div className="stack"><div className="hud"><span>زمان: <b>{fmtDuration(Math.ceil(left))}</b></span><span>درست: <b>{fa(right)}</b></span></div>
      <div className="card" style={{ display: 'grid', placeItems: 'center', minHeight: 190, background: '#fff' }}><span style={{ fontWeight: 900, fontSize: 'clamp(62px, 15vw, 104px)', lineHeight: 1.4, color: COLORS[card.ink]![1] }}>{COLORS[card.word]![0]}</span></div>
      <p className="muted" style={{ textAlign: 'center' }}>واژه با چه رنگی نوشته شده است؟</p>
      <div className="board" style={columns(2)}>{COLORS.map(([name, hex], i) => <button key={name} className="btn" style={{ minHeight: 58 }} onClick={() => answer(i)}><span style={{ width: 16, height: 16, borderRadius: 16, background: hex }} />{name}</button>)}</div></div>
  );
};

interface Puzzle { seq: number[]; answer: number; rule: string; options: number[] }
const RULES: ((hard: number) => { seq: number[]; rule: string })[] = [
  () => { const a = int(2, 12), d = int(3, 9); return { seq: Array.from({ length: 6 }, (_, i) => a + i * d), rule: `هر بار ${fa(d)} تا اضافه می‌شود.` }; },
  () => { const a = int(70, 95), d = int(4, 9); return { seq: Array.from({ length: 6 }, (_, i) => a - i * d), rule: `هر بار ${fa(d)} تا کم می‌شود.` }; },
  () => { const a = int(1, 4), r = int(2, 3); return { seq: Array.from({ length: 6 }, (_, i) => a * r ** i), rule: `هر عدد ${r === 2 ? 'دو' : 'سه'} برابر عدد قبل است.` }; },
  () => { const a = int(1, 9); return { seq: Array.from({ length: 6 }, (_, i) => a + (i * (i + 1)) / 2), rule: 'فاصله‌ها یکی‌یکی بزرگ‌تر می‌شوند.' }; },
  () => { const a = int(3, 15), p = int(5, 9), m = int(1, 4); return { seq: Array.from({ length: 6 }, (_, i) => a + Math.ceil(i / 2) * p - Math.floor(i / 2) * m), rule: `یک در میان ${fa(p)} تا اضافه و ${fa(m)} تا کم می‌شود.` }; },
  () => { const c = int(0, 6); return { seq: Array.from({ length: 6 }, (_, i) => (i + 1) ** 2 + c), rule: c ? `مربع عددها به‌علاوه‌ی ${fa(c)}.` : 'مربع عددهای پشت سر هم.' }; },
  () => { const s = [int(1, 4), int(2, 6)]; while (s.length < 6) s.push(s.at(-1)! + s.at(-2)!); return { seq: s, rule: 'هر عدد جمع دو عدد قبلی است.' }; },
  () => { const a = int(2, 9), b = int(20, 40), d = int(2, 5); return { seq: [a, b, a + d, b - d, a + 2 * d, b - 2 * d], rule: 'دو دنباله یک در میان کنار هم آمده‌اند.' }; },
];
function puzzle(i: number): Puzzle {
  const { seq, rule } = RULES[i]!(i);
  const answer = seq.at(-1)!;
  const options = new Set([answer]);
  while (options.size < 4) { const o = answer + pickOffset(); if (o > 0) options.add(o); }
  return { seq: seq.slice(0, -1), answer, rule, options: shuffle([...options]) };
}
const pickOffset = () => [-10, -5, -3, -2, -1, 1, 2, 3, 4, 6, 10][int(0, 10)]!;
export const Patterns: Board = ({ onEnd }) => {
  const [puzzles] = useState(() => RULES.map((_, i) => puzzle(i)));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const p = puzzles[at]!;
  const next = () => { if (at + 1 === puzzles.length) return onEnd({ score: clamp((right / puzzles.length) * 100), text: `${fa(right)} دنباله از ${fa(puzzles.length)} دنباله را کشف کردید.` }); setAt(at + 1); setPicked(null); };
  return (
    <div className="stack lg" style={{ maxWidth: 640, width: '100%', marginInline: 'auto' }}><div className="hud"><span>دنباله‌ی <b>{fa(at + 1)}</b> از {fa(puzzles.length)}</span><span>درست: <b>{fa(right)}</b></span></div>
      <div className="row wrap" style={{ justifyContent: 'center', fontWeight: 850, fontSize: 'clamp(28px, 6vw, 44px)', gap: 22 }}>{p.seq.map((n, i) => <span key={i}>{fa(n)}</span>)}<span style={{ color: 'var(--primary)' }}>{picked === null ? '؟' : fa(p.answer)}</span></div>
      <div className="board" style={columns(4)}>{p.options.map((o) => <button key={o} className={cx('cell', picked !== null && o === p.answer && 'found', picked === o && o !== p.answer && 'wrong')} disabled={picked !== null} onClick={() => { setPicked(o); if (o === p.answer) setRight(right + 1); }}>{fa(o)}</button>)}</div>
      <div className="row between" style={{ minHeight: 48 }} role="status">{picked !== null && <><span className="row small"><Lightbulb size={18} />{p.rule}</span><button className="btn primary" autoFocus onClick={next}>{at + 1 === puzzles.length ? 'پایان' : 'بعدی'}</button></>}</div></div>
  );
};

const SIDE = 4;
const press = (on: boolean[], i: number) => on.map((v, j) => { const dx = Math.abs((i % SIDE) - (j % SIDE)); const dy = Math.abs(Math.floor(i / SIDE) - Math.floor(j / SIDE)); return dx + dy <= 1 ? !v : v; });
/** Built backwards from a solved board, so every puzzle can be solved. */
const lanternBoard = (steps: number): boolean[] => {
  const b = shuffle(Array.from({ length: SIDE * SIDE }, (_, i) => i)).slice(0, steps).reduce(press, Array<boolean>(SIDE * SIDE).fill(false));
  return b.some(Boolean) ? b : lanternBoard(steps);
};
export const Lanterns: Board = ({ onEnd }) => {
  const [level, setLevel] = useState(0);
  const [first, setFirst] = useState(() => lanternBoard(2));
  const [on, setOn] = useState(first);
  const [moves, setMoves] = useState(0);
  const load = (l: number) => { const b = lanternBoard(l + 2); setLevel(l); setFirst(b); setOn(b); };
  const tap = (i: number) => {
    const now = press(on, i);
    setOn(now); setMoves(moves + 1);
    if (now.some(Boolean)) return;
    if (level === 2) setTimeout(() => onEnd({ score: clamp(100 - Math.max(0, moves + 1 - 9) * 2), text: `سه باغ در ${fa(moves + 1)} حرکت آرام شد.` }), 500);
    else setTimeout(() => load(level + 1), 700);
  };
  return <div className="stack"><div className="hud"><span>باغ <b>{fa(level + 1)}</b> از ۳</span><span>حرکت: <b>{fa(moves)}</b></span><button className="btn quiet sm" onClick={() => setOn(first)}>از نو چیدن</button></div><div className="board" style={{ ...columns(SIDE), maxWidth: 380 }}>{on.map((v, i) => <button key={i} className={cx('cell', v && 'lit')} aria-pressed={v} aria-label={`فانوس ${fa(i + 1)}، ${v ? 'روشن' : 'خاموش'}`} onClick={() => tap(i)}><Lightbulb strokeWidth={1.5} opacity={v ? 1 : 0.25} /></button>)}</div></div>;
};

export const Sand: Board = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const paint = () => {
    const c = canvas.current!;
    const scale = Math.min(2, devicePixelRatio);
    c.width = c.clientWidth * scale; c.height = c.clientHeight * scale;
    const g = c.getContext('2d')!;
    g.scale(scale, scale);
    g.fillStyle = '#f0c692'; g.fillRect(0, 0, c.clientWidth, c.clientHeight);
    const grains = Math.min(26_000, (c.clientWidth * c.clientHeight) / 14);
    for (let i = 0; i < grains; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgb(140 105 55 / .13)' : 'rgb(255 250 235 / .4)'; g.fillRect(Math.random() * c.clientWidth, Math.random() * c.clientHeight, 1.4, 1.4); }
    for (const [x, y, r] of [[0.2, 0.68, 34], [0.27, 0.76, 20], [0.78, 0.3, 28]] as const) {
      const [px, py] = [c.clientWidth * x, c.clientHeight * y];
      for (let k = 4; k > 0; k--) { g.strokeStyle = 'rgb(150 115 65 / .3)'; g.lineWidth = 2; g.beginPath(); g.ellipse(px, py, r + k * 9, r * 0.75 + k * 9, 0, 0, 7); g.stroke(); }
      const shade = g.createRadialGradient(px - r / 3, py - r / 3, 2, px, py, r);
      shade.addColorStop(0, '#7a81c4'); shade.addColorStop(1, '#3a4080');
      g.fillStyle = shade; g.beginPath(); g.ellipse(px, py, r, r * 0.75, 0, 0, 7); g.fill();
    }
  };
  useEffect(paint, []);
  const where = (e: PointerEvent) => { const b = canvas.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const draw = (e: PointerEvent) => {
    if (!last.current) return;
    const p = where(e);
    const g = canvas.current!.getContext('2d')!;
    const [dx, dy] = [p.x - last.current.x, p.y - last.current.y];
    const length = Math.hypot(dx, dy);
    if (length < 2) return;
    const [nx, ny] = [-dy / length, dx / length];
    // A five-toothed rake: each tooth leaves a dark groove with a lit edge.
    for (let t = -2; t <= 2; t++) for (const [shift, color] of [[0, 'rgb(150 112 60 / .5)'], [2.2, 'rgb(255 248 228 / .65)']] as const) {
      const o = t * 9 + shift;
      g.strokeStyle = color; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(last.current.x + nx * o, last.current.y + ny * o); g.lineTo(p.x + nx * o, p.y + ny * o); g.stroke();
    }
    last.current = p;
  };
  return <div className="stack"><canvas ref={canvas} className="sand" role="img" aria-label="باغ شنی؛ برای کشیدن نقش، انگشت یا موس را بکشید" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = where(e); }} onPointerMove={draw} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} /><div><button className="btn" onClick={paint}><Eraser size={18} />صاف کردن شن</button></div></div>;
};
