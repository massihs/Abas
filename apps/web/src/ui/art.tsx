import { MOODS, type MoodLevel } from '@mindset/shared';
import { Cloud as CloudIcon, CloudLightning, CloudRain, CloudSun, Sun } from 'lucide-react';
import { type CSSProperties, type ReactNode, useId } from 'react';

/**
 * The picture language of MINDSET: flat pigments of Persian miniature painting, light from the upper left,
 * paler with distance. Every landscape is drawn from an hour, a seed and a few effects, so no two are alike.
 */
interface Palette { air: [string, string, string]; disc: string; far: string; farShade: string; snow: string; snowShade: string; mid: string; midEdge: string; near: string; nearEdge: string; tree: string; treeShade: string; cloud: string; cloudShade: string; light?: boolean }
export const HOURS = {
  dawn: { air: ['#363c96', '#a84e86', '#ffc79b'], disc: '#ffe9b8', far: '#a884cc', farShade: '#8464b1', snow: '#ffeef0', snowShade: '#d5b4df', mid: '#5b74c4', midEdge: '#8fa2e0', near: '#23857f', nearEdge: '#4fb3a4', tree: '#125a5e', treeShade: '#0b444b', cloud: '#ffe3dc', cloudShade: '#f2b9bf' },
  day: { air: ['#6cc6ec', '#b9e6ee', '#fff0cd'], disc: '#ffc940', far: '#97addf', farShade: '#7690cd', snow: '#ffffff', snowShade: '#cfdcf5', mid: '#4eb4a4', midEdge: '#86d3bf', near: '#1f8a6f', nearEdge: '#53b48f', tree: '#0f5f56', treeShade: '#094842', cloud: '#ffffff', cloudShade: '#d6ebf5', light: true },
  sun: { air: ['#5dbdf0', '#a9e3ea', '#ffe89c'], disc: '#ffb91f', far: '#a99fdd', farShade: '#8c80ca', snow: '#ffffff', snowShade: '#dcd6f6', mid: '#79c67f', midEdge: '#aee09a', near: '#239070', nearEdge: '#62bd86', tree: '#0e6150', treeShade: '#08483d', cloud: '#ffffff', cloudShade: '#dcf0f3', light: true },
  dusk: { air: ['#2e2a78', '#b0457f', '#ff9d62'], disc: '#ffcf70', far: '#75449a', farShade: '#573080', snow: '#ffd2c2', snowShade: '#b37bb3', mid: '#8f3570', midEdge: '#c25c86', near: '#43215f', nearEdge: '#74407f', tree: '#2a1348', treeShade: '#1d0b37', cloud: '#e889a0', cloudShade: '#b75a8d' },
  night: { air: ['#0c1147', '#1f2b80', '#5560bd'], disc: '#ffedb5', far: '#3f4ca8', farShade: '#2f3a8c', snow: '#cdd5ff', snowShade: '#7c87d6', mid: '#27327f', midEdge: '#4754ad', near: '#172060', nearEdge: '#333f94', tree: '#0d144a', treeShade: '#080d38', cloud: '#4b57b0', cloudShade: '#38439a' },
  mist: { air: ['#b4bfe8', '#dcdcf3', '#fbeaea'], disc: '#fffaf0', far: '#b3b9e3', farShade: '#9aa2d5', snow: '#ffffff', snowShade: '#d8dbf3', mid: '#8b99d3', midEdge: '#b3bce6', near: '#5f72bb', nearEdge: '#8a9ad4', tree: '#42549e', treeShade: '#324287', cloud: '#ffffff', cloudShade: '#dfe1f4', light: true },
  spring: { air: ['#f7aeb9', '#fdd5cf', '#fff1d6'], disc: '#fffdf4', far: '#c2a4e0', farShade: '#a686cc', snow: '#ffffff', snowShade: '#e6d5f4', mid: '#85c9ab', midEdge: '#b8e3c4', near: '#2c9579', nearEdge: '#67bd98', tree: '#135f58', treeShade: '#0c4844', cloud: '#ffffff', cloudShade: '#ffdfe0', light: true },
  desert: { air: ['#f28f4e', '#fbbd6c', '#ffe7ad'], disc: '#fff4d1', far: '#d9714f', farShade: '#bc563f', snow: '#ffe6cf', snowShade: '#eab08f', mid: '#c4503f', midEdge: '#e98c62', near: '#83293f', nearEdge: '#b5484a', tree: '#571a36', treeShade: '#40102a', cloud: '#ffe5c2', cloudShade: '#fac28d', light: true },
  rain: { air: ['#2e4079', '#5470a4', '#aebfd8'], disc: '#e8ecf5', far: '#6379ae', farShade: '#4e6399', snow: '#dde6f5', snowShade: '#9fb0d3', mid: '#435a93', midEdge: '#6f86b9', near: '#26407a', nearEdge: '#4b66a1', tree: '#182e63', treeShade: '#10224f', cloud: '#a7b6d6', cloudShade: '#7e90b9' },
  storm: { air: ['#191a4d', '#413f83', '#86709f'], disc: '#8d86b8', far: '#4a4688', farShade: '#383573', snow: '#aaa6d3', snowShade: '#6c67a6', mid: '#312f6e', midEdge: '#544f97', near: '#201f55', nearEdge: '#3f3c80', tree: '#151443', treeShade: '#0d0c33', cloud: '#5d5996', cloudShade: '#454180' },
} satisfies Record<string, Palette>;
export type Hour = keyof typeof HOURS;
export type Effect = 'birds' | 'clouds' | 'rain' | 'stars' | 'sea' | 'fire' | 'wind' | 'pool' | 'blossom' | 'bolt' | 'moon' | 'kiosk' | 'path' | 'bare' | 'nodisc';
export const isLight = (h: Hour) => Boolean((HOURS[h] as Palette).light);

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A soft skyline through evenly spaced heights. */
export function ridge(w: number, ys: number[]) {
  const step = w / (ys.length - 1);
  return ys.slice(1).reduce((d, y, i) => { const m = (i + 0.5) * step; return `${d}C${m} ${ys[i]} ${m} ${y} ${(i + 1) * step} ${y}`; }, `M0 ${ys[0]}`);
}
/** The pointed Persian arch, standing on (x, y). */
export const arch = (x: number, y: number, w: number, h: number) => `M${x} ${y}V${y - h * 0.56}C${x} ${y - h * 0.8} ${x + w * 0.3} ${y - h * 0.9} ${x + w / 2} ${y - h}C${x + w * 0.7} ${y - h * 0.9} ${x + w} ${y - h * 0.8} ${x + w} ${y - h * 0.56}V${y}Z`;

const Hill = ({ w, h, ys, fill, edge, k }: { w: number; h: number; ys: number[]; fill: string; edge?: string; k: number }) => (
  <g><path d={`${ridge(w, ys)}V${h}H0Z`} fill={fill} />{edge && <path d={ridge(w, ys)} fill="none" stroke={edge} strokeWidth={2.4 * k} />}</g>
);

function Damavand({ x, y, h, half, p, id }: { x: number; y: number; h: number; half: number; p: Palette; id: string }) {
  const t = y - h;
  const right = `Q${x + half * 0.32} ${y - h * 0.42} ${x + half} ${y}`;
  const body = `M${x - half} ${y}Q${x - half * 0.3} ${y - h * 0.42} ${x - h * 0.05} ${t}Q${x} ${t - h * 0.03} ${x + h * 0.05} ${t + h * 0.01}${right}Z`;
  const shade = `M${x} ${t - h * 0.015}L${x + h * 0.05} ${t + h * 0.01}${right}H${x + half * 0.14}L${x + half * 0.02} ${y - h * 0.26}L${x + half * 0.1} ${y - h * 0.44}L${x - half * 0.02} ${y - h * 0.6}L${x + half * 0.04} ${y - h * 0.8}Z`;
  const teeth = [0.44, 0.62, 0.5, 0.7, 0.52, 0.66, 0.42, 0.6, 0.48];
  const cap = `M${x - half} ${t - 30}H${x + half}V${y - h * 0.6}${teeth.map((v, i) => `L${x + half * 0.5 - (i * half) / 8} ${y - h * v}`).join('')}L${x - half} ${y - h * 0.6}Z`;
  return (
    <g>
      <clipPath id={id}><path d={cap} /></clipPath>
      <path d={body} fill={p.far} /><path d={shade} fill={p.farShade} />
      <g clipPath={`url(#${id})`}><path d={body} fill={p.snow} /><path d={shade} fill={p.snowShade} /></g>
    </g>
  );
}
/** A cypress whose tip leans with the wind, as painters of gardens drew it. */
const Cypress = ({ x, y, h, p }: { x: number; y: number; h: number; p: Palette }) => {
  const w = h * 0.21;
  const tip = x + w * 0.34;
  const right = `C${x + w * 0.9} ${y - h * 0.62} ${x + w * 1.1} ${y - h * 0.12} ${x} ${y}`;
  return <g><path d={`M${x - w * 0.09} ${y - h * 0.06}h${w * 0.18}v${h * 0.12}h${-w * 0.18}z`} fill={p.treeShade} /><path d={`M${x} ${y}C${x - w * 1.1} ${y - h * 0.12} ${x - w * 0.8} ${y - h * 0.62} ${tip} ${y - h}${right}Z`} fill={p.tree} /><path d={`M${tip} ${y - h}${right}C${x + w * 0.35} ${y - h * 0.2} ${x + w * 0.05} ${y - h * 0.55} ${tip} ${y - h}Z`} fill={p.treeShade} /></g>;
};
const Blossom = ({ x, y, h, p }: { x: number; y: number; h: number; p: Palette }) => (
  <g transform={`translate(${x} ${y}) scale(${h / 100})`}>
    <path d="M-4 4C-2-22-10-34-22-48l5-3c8 8 13 14 16 22 0-16 4-28 14-40l5 3C8-50 4-34 6 4z" fill={p.treeShade} />
    {[[-30, -58, 17], [-6, -78, 22], [22, -70, 19], [36, -50, 14], [4, -54, 18]].map(([a, b, r]) => <circle key={`${a}`} cx={a} cy={b} r={r} fill="#f58aa0" />)}
    {[[-34, -64, 11], [-11, -86, 14], [17, -77, 12]].map(([a, b, r]) => <circle key={`${a}`} cx={a} cy={b} r={r} fill="#ffb8c0" />)}
    {[[-26, -50], [-2, -70], [12, -58], [30, -60], [40, -46], [-14, -92], [22, -84], [2, -44]].map(([a, b]) => <circle key={`${a}`} cx={a} cy={b} r="3" fill="#fff" />)}
  </g>
);
/** The curled cloud of miniature painting. */
export const Cloud = ({ x, y, s, c, shade, o = 1 }: { x: number; y: number; s: number; c: string; shade: string; o?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
    <path d="M2 44C-4 26 14 14 30 20 36-4 74-8 86 14c14-10 38-2 38 16 20-6 34 8 28 22-3 7-10 9-18 9H16C8 61 4 54 2 44z" fill={c} />
    <path d="M3 48c22 7 48-2 70-1s44 10 78 5c-3 7-9 9-17 9H16C9 61 5 56 3 48z" fill={shade} />
    <path d="M50 34c-2-14 20-16 20-1 0 10-15 9-13 0" fill="none" stroke={shade} strokeWidth="3.4" strokeLinecap="round" />
    <path d="M100 38c0-10 15-10 15 0" fill="none" stroke={shade} strokeWidth="3.4" strokeLinecap="round" />
  </g>
);
/** An open garden kiosk after the one over Hafez in Shiraz: slender columns under a copper hat. */
const Kiosk = ({ x, y, s, lit }: { x: number; y: number; s: number; lit: boolean }) => {
  const c = lit ? { stone: '#a9a3dc', shade: '#7f79bd', roof: '#2e8fa6', roofShade: '#206f8a', tile: '#ffd27a' } : { stone: '#fdf0dc', shade: '#e3bd98', roof: '#23aca4', roofShade: '#118586', tile: '#f4b02a' };
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {lit && <path d="M-66-10v-74H66v74z" fill="#ffcf73" opacity=".85" />}
      <path d="M-104 0h208v12h-208z" fill={c.shade} /><path d="M-94-10H94V0H-94z" fill={c.stone} /><path d="M60-10h34V0H52z" fill={c.shade} />
      {[-70, -38, 28, 60].map((a) => <g key={a}><path d={`M${a}-10h11v-70h-11z`} fill={c.stone} /><path d={`M${a + 7}-10h4v-70h-4z`} fill={c.shade} /><path d={`M${a - 3}-80h17v-7h-17z`} fill={c.stone} /></g>)}
      <path d="M-24-10h48v-20h-48z" fill={c.stone} /><path d="M10-10h14v-20H4z" fill={c.shade} />
      <path d="M-82-100H82v13H-82z" fill={c.stone} /><path d="M38-100h44v13H30z" fill={c.shade} /><path d="M-82-93H82v3H-82z" fill={c.tile} />
      <path d="M-88-100C-80-113-52-117-32-128c14-8 24-10 32-16 8 6 18 8 32 16 20 11 48 15 56 28z" fill={c.roof} /><path d="M0-144c8 6 18 8 32 16 20 11 48 15 56 28H26C20-118 12-130 0-144z" fill={c.roofShade} />
      <circle cx="0" cy="-147" r="4" fill={c.tile} />
    </g>
  );
};
const Fire = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="4" rx="74" ry="13" fill="#ffb347" opacity=".3" />
    <g className="flame"><path d="M0 4C-34 4-36-28-18-46c0 10 6 14 10 14C-12-54 2-70 8-84c4 18 28 30 24 58C31-8 20 4 0 4z" fill="#f2653a" /><path d="M2 4C-18 4-20-16-8-28c2 8 6 8 8 6 0-12 6-20 10-26 2 12 12 18 10 32C19-4 12 4 2 4z" fill="#ffc24b" /></g>
    <path d="m-40-4 78 14-2 9-78-14zM40-4l-78 14 2 9 78-14z" fill="#4a1c33" />
  </g>
);

export interface LandProps { hour: Hour; seed?: number; w?: number; h?: number; fx?: Effect[]; /** Where the summit stands, 0 at the left edge. */ peak?: number; /** Height of the mountain; lower it to leave room for words. */ rise?: number; /** Where the plain begins, as a share of the height. */ horizon?: number; /** The part of the sky a title is written on, right of x and above y, both as shares. Nothing is drawn there. */ clear?: Clear; ground?: string; className?: string; style?: CSSProperties }
const Path = ({ x, y, d, k }: { x: number; y: number; d: number; k: number }) => { const q = (dx: number, f: number) => `${(x + dx * k).toFixed(1)} ${(y + d * f).toFixed(1)}`; return <path d={`M${q(0, 0)}C${q(34, 0.24)} ${q(-26, 0.3)} ${q(-34, 0.5)}S${q(-70, 0.8)} ${q(-90, 1)}H${(x + 70 * k).toFixed(1)}C${q(50, 0.8)} ${q(18, 0.7)} ${q(20, 0.52)}S${q(60, 0.24)} ${q(9, 0)}Z`} fill="#ffe7bd" />; };

export interface Clear { x: number; y: number }
export function Land({ hour, seed = 1, w = 400, h = 300, fx = [], peak, rise = 1, horizon = 0.76, clear, ground, className = 'land', style }: LandProps) {
  const p = HOURS[hour] as Palette;
  const id = useId();
  const r = rng(seed * 977);
  const px = w * (peak ?? 0.3 + r() * 0.4);
  // Everything is drawn to one scale: it shrinks in narrow frames, and further when the words reach across the mountain.
  const crossed = clear && clear.x * w < px + h * 0.3;
  const u = Math.min(h, w * 1.05, crossed ? Math.max(0.36, (horizon - clear.y) / 0.58) * h : h);
  const k = u / 300;
  const written = (x: number, y: number) => !!clear && x > clear.x * w && y < clear.y * h;
  const has = (e: Effect) => fx.includes(e);
  // White words need the deep part of the sky, so the pale band by the horizon starts below them.
  const sky = p.light || !clear ? 0 : Math.min(0.9, clear.y + 0.02);
  const tall = u * (0.46 + r() * 0.08) * rise;
  const half = Math.min(w * 0.5, tall * 1.75);
  const base = h * horizon;
  const n = Math.max(4, Math.round(w / h / 0.34));
  const heights = (y: number, amp: number) => Array.from({ length: n + 1 }, (_, i) => h * y + (i % 2 ? -1 : 1) * u * amp * (0.35 + r() * 0.65));
  const back = heights(horizon - 0.08, 0.05);
  const mid = heights(horizon - 0.02, 0.045);
  const near = heights(horizon + 0.09, 0.035);
  const at = (ys: number[], x: number) => { const i = Math.min(ys.length - 2, Math.floor((x / w) * (ys.length - 1))); const f = (x / w) * (ys.length - 1) - i; const e = f * f * (3 - 2 * f); return ys[i]! * (1 - e) + ys[i + 1]! * e; };
  const side = px < w / 2 ? 1 : -1;
  const sunX = px - side * half * 0.62;
  const sunR = u * 0.1;
  const sunY = base - tall * (hour === 'dawn' || hour === 'dusk' ? 0.52 : 1);
  const grove = px + side * half * (0.62 + r() * 0.2);
  const trees = Array.from({ length: Math.round(3 + (w / h) * 1.7) }, (_, i) => { const x = i < 3 ? grove + (i - 1) * u * 0.105 : w * (0.03 + r() * 0.94); return { x, h: u * (i < 3 ? [0.27, 0.36, 0.23][i]! : 0.1 + r() * 0.11), back: i >= 3 }; }).filter((t) => t.x > 0 && t.x < w && !(t.back && written(t.x + 16 * k, base - t.h)));
  const homeX = px - side * half * 0.1;
  const drops = Math.round(26 * Math.sqrt(w / h));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={className} style={style}>
      <defs><linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.air[0]} /><stop offset={Math.max(0.46, sky)} stopColor={p.air[1]} /><stop offset={Math.min(1, Math.max(0.78, sky + 0.2))} stopColor={p.air[2]} /></linearGradient></defs>
      <path d={`M0 0h${w}v${h}H0z`} fill={`url(#${id}a)`} />
      {has('stars') && Array.from({ length: Math.round(22 * Math.sqrt(w / h)) }, (_, i) => { const x = r() * w; const y = r() * h * 0.5; const s = (0.6 + r() * 1.5) * k; const behind = written(x + 12 * k, y); return i % 5 || behind ? <circle key={i} cx={x} cy={y} r={s} fill="#fff" opacity={behind ? 0.12 : 0.35 + r() * 0.6} /> : <path key={i} className="twinkle" style={{ animationDelay: `${i * 0.37}s` }} d={`M${x} ${y - 6 * k}q${k} ${5 * k} ${6 * k} ${6 * k}q${-5 * k} ${k} ${-6 * k} ${6 * k}q${-k} ${-5 * k} ${-6 * k} ${-6 * k}q${5 * k} ${-k} ${6 * k} ${-6 * k}z`} fill="#fff3cd" />; })}
      {has('moon') ? <path transform={`translate(${sunX} ${sunY}) scale(${sunR / 10})`} d="M3-9.6A10 10 0 1 0 9.8 3 8.2 8.2 0 0 1 3-9.6z" fill={p.disc} />
        : hour !== 'storm' && !has('nodisc') && <g><circle cx={sunX} cy={sunY} r={sunR * 2.5} fill={p.disc} opacity=".16" /><circle cx={sunX} cy={sunY} r={sunR * 1.7} fill={p.disc} opacity=".24" /><circle cx={sunX} cy={sunY} r={sunR} fill={p.disc} /></g>}
      {has('birds') && !written(px + side * half * 0.62 + 100 * k, base - tall * 0.95) && [0, 1, 2, 3].map((i) => <path key={i} d={`M${px + side * half * 0.62 + i * 24 * k - (i % 2) * 8 * k} ${base - tall * 0.95 + (i % 3) * 13 * k}q${6 * k} ${-7 * k} ${10 * k} 0q${5 * k} ${-7 * k} ${10 * k} ${-1 * k}`} fill="none" stroke={p.treeShade} strokeWidth={2.2 * k} strokeLinecap="round" />)}
      {!has('sea') && !has('bare') && <><Damavand x={px} y={base} h={tall} half={half} p={p} id={`${id}b`} /><Hill w={w} h={h} ys={back} fill={p.farShade} k={k} /></>}
      {has('clouds') && [[side * half * 0.5, 0.62, 0.8], [side * half * 1.15, 0.92, 0.6], [side * -half * 1.3, 0.72, 0.7], [side * half * 2.1, 0.8, 0.85]].map(([a, b, s], i) => written(px + a! + 100 * s! * k, base - tall * b! - 50 * k) ? null : <g key={i} className={i % 2 ? 'drift b' : 'drift'}><Cloud x={px + a! - 75 * s! * k + (r() - 0.5) * 30 * k} y={base - tall * b! - 40 * k} s={s! * k} c={p.cloud} shade={p.cloudShade} /></g>)}
      {has('bolt') && <path className="bolt" transform={`translate(${px + side * half * 0.52} ${base - tall * 0.66}) scale(${k * 0.95})`} d="M14 0-10 44h16L-2 84l34-50H15L28 0z" fill="#ffd469" />}
      {has('sea') ? [-0.12, -0.04, 0.05, 0.14].map((d) => horizon + d).map((y, i) => <g key={y} className={i % 2 ? 'swell b' : 'swell'}><Hill w={w * 1.2} h={h} ys={Array.from({ length: n * 2 + 1 }, (_, j) => h * y + (j % 2 ? -1 : 1) * h * 0.012 * (i + 1))} fill={[p.far, p.mid, p.near, p.tree][i]!} edge={i ? (i === 3 ? p.nearEdge : '#ffffffaa') : undefined} k={k} /></g>) : (
        <>
          <Hill w={w} h={h} ys={mid} fill={p.mid} edge={p.midEdge} k={k} />
          {trees.filter((t) => t.back).map((t) => <Cypress key={t.x} x={t.x} y={at(mid, t.x) + h * 0.02} h={t.h} p={p} />)}
          {has('kiosk') && <Kiosk x={homeX} y={at(near, homeX) + h * 0.004} s={k * 0.56} lit={!p.light} />}
          <Hill w={w} h={h} ys={near} fill={p.near} edge={p.nearEdge} k={k} />
          {trees.filter((t) => !t.back).map((t) => <Cypress key={t.x} x={t.x} y={at(near, t.x) + h * 0.02} h={t.h} p={p} />)}
          {has('blossom') && [0.12, clear && !crossed ? 0.5 : 0.8].map((f, i) => <Blossom key={f} x={w * f} y={at(near, w * f) + h * 0.02} h={u * (i ? 0.3 : 0.38)} p={p} />)}
          {has('path') && <Path x={w * 0.52} y={at(near, w * 0.52) + 1} d={h - at(near, w * 0.52)} k={k} />}
          {has('pool') && <g><ellipse cx={homeX} cy={h * (horizon + 0.165)} rx={u * 0.36} ry={u * 0.043} fill={p.light ? '#fbe7cb' : p.nearEdge} /><ellipse cx={homeX} cy={h * (horizon + 0.165) - u * 0.004} rx={u * 0.335} ry={u * 0.034} fill={p.light ? '#3fb8cf' : p.midEdge} /><path d={`M${homeX - u * 0.2} ${h * (horizon + 0.165) - u * 0.01}h${u * 0.17}M${homeX + u * 0.02} ${h * (horizon + 0.165) + u * 0.006}h${u * 0.16}`} stroke="#ffffffb0" strokeWidth={2.4 * k} strokeLinecap="round" /></g>}
          {has('fire') && <Fire x={w * 0.5} y={h * 0.9} s={k * 0.95} />}
        </>
      )}
      {has('wind') && [0.3, 0.42, 0.54].map((y, i) => <path key={y} className="gust" style={{ animationDelay: `${i * 0.8}s` }} d={`M${w * (0.1 + i * 0.12)} ${h * y}h${w * 0.34}c${26 * k} 0 ${26 * k} ${-26 * k} ${4 * k} ${-26 * k}c${-12 * k} 0 ${-14 * k} ${14 * k} ${-4 * k} ${15 * k}`} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth={3 * k} strokeLinecap="round" />)}
      {has('rain') && <g className="rain" stroke="#dfe8ff" strokeWidth={1.8 * k} strokeLinecap="round">{Array.from({ length: drops }, (_, i) => { const x = r() * w; const y = h * (0.24 + r() * 0.6); return <line key={i} x1={x} y1={y} x2={x - 4 * k} y2={y + 16 * k} style={{ animationDelay: `${r() * 1.1}s` }} />; })}</g>}
      {ground && <path d={`${ridge(w, [h * 0.97, h * 0.935, h * 0.965, h * 0.93, h * 0.955])}V${h + 2}H0Z`} fill={ground} />}
    </svg>
  );
}

/* Tilework ---------------------------------------------------------------- */
export const star = (x: number, y: number, r: number, inner = 0.7654) => `M${Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; const q = i % 2 ? r * inner : r; return `${(x + Math.sin(a) * q).toFixed(1)} ${(y - Math.cos(a) * q).toFixed(1)}`; }).join('L')}Z`;
/** A window onto a landscape: the cover of a podcast episode. */
export function Window({ children, frame, tile }: { children: ReactNode; frame: string; tile: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 300 300" aria-hidden="true" className="land" preserveAspectRatio="xMidYMid slice">
      <clipPath id={id}><path d={arch(66, 300, 168, 250)} /></clipPath>
      <path d="M0 0h300v300H0z" fill={frame} />
      {[[30, 34], [270, 34], [30, 104], [270, 104], [30, 174], [270, 174], [30, 244], [270, 244]].map(([x, y]) => <path key={`${x}${y}`} d={star(x!, y!, 24)} fill={tile} opacity=".55" />)}
      <path d={arch(52, 304, 196, 274)} fill={tile} /><path d={arch(60, 302, 180, 260)} fill="#fff3dc" />
      <g clipPath={`url(#${id})`}><g transform="translate(66 50)"><svg width="168" height="250" viewBox="0 0 168 250">{children}</svg></g></g>
    </svg>
  );
}

/* Mood --------------------------------------------------------------------- */
export interface View { hour: Hour; fx?: Effect[]; seed?: number; peak?: number }
/** One garden under every weather: only the sky changes with the mood. */
export const MOOD_VIEWS: Record<number, View> = {
  1: { hour: 'storm', fx: ['clouds', 'rain', 'bolt', 'kiosk', 'pool'] }, 2: { hour: 'rain', fx: ['clouds', 'rain', 'kiosk', 'pool'] }, 3: { hour: 'mist', fx: ['clouds', 'kiosk', 'pool'] },
  4: { hour: 'day', fx: ['clouds', 'birds', 'kiosk', 'pool'] }, 5: { hour: 'sun', fx: ['birds', 'blossom', 'kiosk', 'pool'] },
};
/** An arched window with one mood's weather behind it. */
export function MoodWindow({ level }: { level: number }) {
  const id = useId();
  const v = MOOD_VIEWS[level]!;
  return (
    <svg className="window" viewBox="0 0 100 128" aria-hidden="true">
      <clipPath id={id}><path d={arch(5, 124, 90, 119)} /></clipPath>
      <path className="frame" d={arch(0, 128, 100, 128)} />
      <g clipPath={`url(#${id})`}><Land hour={v.hour} fx={v.fx!.filter((f) => f !== 'kiosk' && f !== 'pool')} seed={4} peak={0.6} rise={1.15} w={100} h={128} className="" /></g>
    </svg>
  );
}
const GLYPHS = [CloudLightning, CloudRain, CloudIcon, CloudSun, Sun];
/** One day of the wall: an eight-pointed tile, coloured and marked by that day's mood. */
export function MoodTile({ level, bare }: { level: number | null; bare?: boolean }) {
  if (level === null) return <svg className="mt" viewBox="0 0 100 100" aria-hidden="true"><path d={star(50, 50, 48)} fill="var(--wall-2)" /></svg>;
  const Icon = GLYPHS[level - 1]!;
  return <svg className="mt" viewBox="0 0 100 100" aria-hidden="true"><path d={star(50, 50, 50)} fill={`var(--mood-${level})`} />{!bare && <Icon x={27} y={22} width={46} height={46} color="var(--mood-ink)" strokeWidth={2.2} />}</svg>;
}
/** Consecutive days side by side, oldest first (time runs right to left, like the text). */
export const MoodStrip = ({ values, label = 'حال روزهای اخیر' }: { values: (number | null)[]; label?: string }) => (
  <span className="strip" role="img" aria-label={`${label}: ${values.map((v) => (v ? MOODS[v as MoodLevel].weather : 'بدون ثبت')).join('، ')}`}>{values.map((v, i) => <MoodTile key={i} level={v} bare />)}</span>
);
export const MoodKey = () => <div className="mood-key">{[1, 2, 3, 4, 5].map((l) => <span key={l}><MoodTile level={l} />{MOODS[l as MoodLevel].weather}</span>)}</div>;
