import { partOfDay } from '@mindset/shared';
import { ArrowRight } from 'lucide-react';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { type Hour, isLight, Land, type View } from './art.tsx';
import { cx } from './kit.tsx';

const darkMedia = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : darkMedia.matches; };
const watchTheme = (changed: () => void) => {
  const seen = new MutationObserver(changed);
  seen.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  darkMedia.addEventListener('change', changed);
  return () => { seen.disconnect(); darkMedia.removeEventListener('change', changed); };
};
export const useDark = () => useSyncExternalStore(watchTheme, isDark);
/** In the dark theme a bright picture becomes the same place after sunset. */
const AFTER_SUNSET: Partial<Record<Hour, Hour>> = { day: 'night', mist: 'night', sun: 'dusk', dawn: 'dusk', spring: 'dusk', desert: 'dusk' };
export const evening = (v: View): View => { const hour = AFTER_SUNSET[v.hour]; return hour ? { ...v, hour, fx: hour === 'night' ? [...(v.fx ?? []).filter((f) => f !== 'birds' && f !== 'clouds'), 'stars', 'moon'] : v.fx } : v; };

const HOUR_NOW = { morning: 'dawn', noon: 'day', evening: 'dusk', night: 'night' } as const;
/** The garden as it would look right now. */
export const nowView = (): View => { const hour = HOUR_NOW[partOfDay()]; return { hour, seed: 11, fx: hour === 'night' ? ['stars', 'moon', 'kiosk', 'pool'] : ['clouds', 'birds', 'kiosk', 'pool'] }; };

/** A landscape that fills its parent, composed for the parent's shape and around the title written on it, and dissolves into the next one. */
export function Scene({ view, ground, peak = 0.32, horizon = 0.76 }: { view: View; ground?: string; peak?: number; horizon?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ ratio, x, y }, setShape] = useState({ ratio: innerWidth > 820 ? 2.4 : 0.8, x: 1, y: 0 });
  const key = `${view.hour} ${view.fx?.join(' ')} ${view.seed}`;
  const [layers, setLayers] = useState([{ key, view }]);
  useEffect(() => { setLayers((l) => (l.at(-1)!.key === key ? l : [...l.slice(-1), { key, view }])); }, [key]); // eslint-disable-line -- the key stands for the view
  useLayoutEffect(() => {
    const el = box.current!;
    const words = [...el.parentElement!.querySelectorAll<HTMLElement>('.hero-text > h1, .hero-text > p, .sky-top > *')];
    const measure = () => {
      const b = el.getBoundingClientRect();
      if (!b.height) return;
      const text = words.map((t) => t.getBoundingClientRect()).filter((t) => t.height);
      const next = { ratio: Math.max(0.45, Math.round((b.width / b.height) * 10) / 10), x: Math.round(Math.min(1, ...text.map((t) => (t.left - b.left) / b.width)) * 50) / 50, y: Math.round(Math.max(0, ...text.map((t) => (t.bottom - b.top) / b.height)) * 50) / 50 };
      setShape((now) => (now.ratio === next.ratio && now.x === next.x && now.y === next.y ? now : next));
    };
    measure();
    const seen = new ResizeObserver(measure);
    [el, ...words].forEach((e) => seen.observe(e));
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={box} className="scene" onAnimationEnd={(e) => { if (e.animationName === 'dissolve') setLayers((l) => l.slice(-1)); }}>
      {layers.map((l) => <Land key={l.key} hour={l.view.hour} fx={l.view.fx} seed={l.view.seed ?? 11} peak={ratio < 1.2 ? 0.4 : (l.view.peak ?? peak)} rise={1.1} horizon={horizon} clear={y ? { x, y } : undefined} w={Math.round(ratio * 300)} h={300} ground={ground} />)}
    </div>
  );
}

/** Opens every page: a place, the title written across its sky, and the way in. */
export function Hero({ view, title, text, back, children, aside, size, fixed }: { view: View; title: ReactNode; text?: ReactNode; back?: [string, string]; children?: ReactNode; aside?: ReactNode; size?: 'tall' | 'slim'; fixed?: boolean }) {
  const dark = useDark();
  const shown = dark && !fixed ? evening(view) : view;
  return (
    <header className={cx('hero', size)} data-light={isLight(shown.hour)}>
      <Scene view={shown} ground="var(--bg)" horizon={size === 'tall' ? 0.78 : 0.83} />
      <div className="hero-in">
        <div className="hero-text">{back && <Link to={back[0]} className="back no-print"><ArrowRight size={18} />{back[1]}</Link>}<h1>{title}</h1>{text && <p>{text}</p>}{children}</div>
        {aside}
      </div>
    </header>
  );
}
