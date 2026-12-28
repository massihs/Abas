import type { ReactNode } from 'react';
import { ridge, star } from './art.tsx';

/** Five weather marks, one per mood level. */
export function Weather({ level, size = 44 }: { level: number; size?: number }) {
  const sun = (cx: number, cy: number, r: number) => <g><path d={star(cx, cy, r * 1.62, 0.72)} fill="#ffcf5c" /><circle cx={cx} cy={cy} r={r} fill="#f79a1e" /></g>;
  const cloud = (fill: string, curl: string, y = 0) => <g transform={`translate(0 ${y})`}><path d="M14 34a8 8 0 0 1 .7-15.9 11.5 11.5 0 0 1 21.8 2.3A7 7 0 0 1 35.5 34z" fill={fill} /><path d="M19.5 26c-.6-5 6.8-5.6 6.8-.3 0 3.6-5 3.3-4.4.1" fill="none" stroke={curl} strokeWidth="2" strokeLinecap="round" /></g>;
  const marks: Record<number, ReactNode> = {
    1: <>{cloud('#6f55b8', '#9d88dc', -5)}<path d="m25 25-7 11h5.500l-2.5 9 10-13h-6l4-7z" fill="#ffc23d" /></>,
    2: <>{cloud('#5f8fd8', '#a9c8f5', -4)}{[16, 24, 32].map((x, i) => <path key={x} d={`M${x} ${33 + (i % 2) * 2.5}c3 4.2 4 5.5 4 7.200a3.8 3.8 0 0 1-7.6 0c0-1.7 1-3 3.6-7.200z`} fill="#3f6fd0" />)}</>,
    3: <><g opacity=".75" transform="translate(10 -8) scale(.8)">{cloud('#b9bfe6', '#b9bfe6')}</g>{cloud('#8f98cf', '#c9cff0', 3)}</>,
    4: <>{sun(31, 17, 8)}{cloud('#a9b9ec', '#f3f5ff', 5)}</>,
    5: sun(24, 24, 12),
  };
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">{marks[level]}</svg>;
}

/** Damavand and the sun, seen through an eight-pointed tile. */
export const Mark = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true"><g><path d="M0 0h64v64H0z" fill="#f4b02a" /><circle cx="43" cy="24" r="8" fill="#fff3d0" /><path d="M2 54q18-8 25-29h3q8 21 26 29z" fill="#c8324f" /><path d="M27 25h3l5 12-4-2-4 4-3-4-3 2z" fill="#fff" /><path d={`${ridge(64, [46, 50, 45, 49])}V64H0z`} fill="#17a398" /></g></svg>
);
