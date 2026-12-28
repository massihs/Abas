import type { ReactNode } from 'react';

/** Five weather marks, one per mood level. */
export function Weather({ level, size = 44 }: { level: number; size?: number }) {
  const sun = (cx: number, cy: number, r: number, rays = true) => (
    <g>
      {rays && Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return <line key={i} x1={cx + Math.cos(a) * (r + 3.5)} y1={cy + Math.sin(a) * (r + 3.5)} x2={cx + Math.cos(a) * (r + 7)} y2={cy + Math.sin(a) * (r + 7)} stroke="#e8a534" strokeWidth="2.6" strokeLinecap="round" />;
      })}
      <circle cx={cx} cy={cy} r={r} fill="#f3b848" />
    </g>
  );
  const cloud = (fill: string, y = 0) => <path transform={`translate(0 ${y})`} d="M14 34a8 8 0 0 1 .7-15.9 11.5 11.5 0 0 1 21.8 2.3A7 7 0 0 1 35.5 34z" fill={fill} />;
  const marks: Record<number, ReactNode> = {
    1: <>{cloud('#55618f', -4)}<path d="m25 27-6 10h5l-2 8 8-11h-5l3-7z" fill="#f3b848" /></>,
    2: <>{cloud('#8094b8', -3)}{[16, 24, 32].map((x, i) => <line key={x} x1={x} y1={35 + (i % 2) * 2} x2={x - 2.5} y2={42 + (i % 2) * 2} stroke="#4d80a8" strokeWidth="2.8" strokeLinecap="round" />)}</>,
    3: <><g opacity=".55" transform="translate(9 -7) scale(.8)">{cloud('#a9b9bd')}</g>{cloud('#a3b4b9', 3)}</>,
    4: <>{sun(30, 17, 8)}{cloud('#c3d4d7', 5)}</>,
    5: sun(24, 24, 11),
  };
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">{marks[level]}</svg>;
}

export const Mark = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="14" r="7.5" fill="#efb04a" /><path d="M1 23c5-5 10-5.5 15.5-2S27 24 31 20v2a9 9 0 0 1-9 9H10a9 9 0 0 1-9-8z" fill="#2f9c97" /></svg>
);

const HILLS: Record<number, [string, string, string]> = {
  0: ['#6b9493', '#2f6a6c', '#1d4a51'], 1: ['#4c5679', '#343d5f', '#242b47'], 2: ['#7189a0', '#4a647c', '#33495f'],
  3: ['#a7bdc0', '#7f9fa3', '#5c8286'], 4: ['#a3cbbf', '#5fa196', '#357f79'], 5: ['#b5d3a6', '#6bb093', '#2f8c7f'],
};
/** The patient's «inner sky»: a mountain landscape whose weather follows the mood. 0 is dawn, before a check-in. */
export function Sky({ level, className = '', children }: { level: number; className?: string; children?: ReactNode }) {
  const [far, mid, near] = HILLS[level]!;
  const sunY = [250, 420, 400, 190, 130, 92][level]!;
  const cloudy = [0.25, 0.75, 0.85, 0.95, 0.6, 0][level]!;
  const cloudFill = level === 1 ? '#5d668c' : level === 2 ? '#9db1c2' : '#ffffff';
  const puff = 'M0 60a30 30 0 0 1 6-59 46 46 0 0 1 86 2 36 36 0 0 1 60 10 25 25 0 0 1 4 47z';
  return (
    <section className={`sky ${className}`} data-mood={level}>
      {[0, 1, 2, 3, 4, 5].map((m) => <div key={m} className={`air${m === level ? ' on' : ''}`} data-m={m} />)}
      <svg className="scene" viewBox="0 0 1000 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <g style={{ transform: `translateY(${sunY}px)` }}>
          <circle cx="235" r="92" fill="#fff3cf" opacity=".28" /><circle cx="235" r="50" fill={level === 3 ? '#fbf4e0' : '#ffd27a'} />
        </g>
        <g opacity={cloudy}>
          <g className="drift"><path d={puff} transform="translate(120 40) scale(1.25)" fill={cloudFill} opacity=".85" /><path d={puff} transform="translate(640 24) scale(.8)" fill={cloudFill} opacity=".55" /></g>
          <g className="drift b"><path d={puff} transform="translate(370 96) scale(.95)" fill={cloudFill} opacity=".65" /></g>
        </g>
        {level > 0 && level <= 2 && (
          <g className="rain" stroke="#dbe7f3" strokeWidth="1.6" strokeLinecap="round">
            {Array.from({ length: 34 }, (_, i) => <line key={i} x1={(i * 137) % 1000} y1={120 + ((i * 71) % 190)} x2={((i * 137) % 1000) - 4} y2={142 + ((i * 71) % 190)} style={{ animationDelay: `${(i * 0.137) % 1.1}s` }} />)}
          </g>
        )}
        <path d="M0 330 90 292l80 24L300 236l44-52q14-14 28 0l50 56 116 70 90-34 120 44 110-32 142 40v92H0z" fill={far} />
        <path d="m318 214 26-30q14-14 28 0l28 32-14-6-12 12-14-10-14 12-12-12z" fill="#fff" opacity={level === 1 ? 0.35 : 0.8} />
        <path d="M0 356c120-46 230-34 350-10s240 22 360-14 200-24 290 0v88H0z" fill={mid} />
        <path d="M0 392c160-40 300-22 470-6s350-24 530-12v46H0z" fill={near} />
      </svg>
      {children}
    </section>
  );
}
