import { fa, type Game, GAME_SKILLS, GAMES, type GameSkill } from '@mindset/shared';
import { ArrowRight, Play } from 'lucide-react';
import { type ComponentType, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { cx } from '../ui/kit.tsx';
import { Lanterns, Memory, Patterns, Sand, Schulte, Sequence, Stroop } from './games/boards.tsx';
import { Assertive, Faces, Pause, Smile, ThoughtTraps } from './games/psych.tsx';

type Best = { refId: string; best: number | null; plays: number };
export interface Result { score: number; text: string }
export type Board = ComponentType<{ onEnd: (r: Result) => void }>;
const BOARDS: Record<string, Board> = { memory: Memory, sequence: Sequence, schulte: Schulte, stroop: Stroop, patterns: Patterns, lanterns: Lanterns, sand: Sand, 'thought-traps': ThoughtTraps, faces: Faces, smile: Smile, pause: Pause, assertive: Assertive };

export function Games() {
  useTitle('بازی‌های ذهنی');
  const [skill, setSkill] = useState<GameSkill | 'all'>('all');
  const bests = useApi<Best[]>('/patient/bests');
  return (
    <div className="page">
      <div className="page-head"><div><h1>بازی‌های ذهنی</h1><p>چند دقیقه تمرین سبک برای شناخت ذهن، حافظه، تمرکز و حل مسئله. امتیازها فقط برای مقایسه با خودتان‌اند و معنای بالینی ندارند.</p></div></div>
      <div className="chips"><button className={cx('chip', skill === 'all' && 'on')} aria-pressed={skill === 'all'} onClick={() => setSkill('all')}>همه</button>{(Object.keys(GAME_SKILLS) as GameSkill[]).map((s) => <button key={s} className={cx('chip', skill === s && 'on')} aria-pressed={skill === s} onClick={() => setSkill(s)}>{GAME_SKILLS[s]}</button>)}</div>
      <div className="tiles">{GAMES.filter((g) => skill === 'all' || g.skill === skill).map((g) => { const b = bests.data?.find((x) => x.refId === g.id); return <Link key={g.id} to={`/games/${g.id}`} className="tile"><h3>{g.title}</h3><p>{g.summary}</p><span className="meta"><span className="chip">{GAME_SKILLS[g.skill]}</span>{g.scored && b?.best != null ? `بهترین امتیاز: ${fa(b.best)}` : `${fa(g.minutes)} دقیقه`}</span></Link>; })}</div>
    </div>
  );
}

export function GamePage() {
  const game = GAMES.find((g) => g.id === useParams().id);
  useTitle(game?.title ?? 'بازی');
  if (!game) return <Navigate to="/games" replace />;
  return <GameRunner key={game.id} game={game} />;
}
function GameRunner({ game }: { game: Game }) {
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const bests = useApi<Best[]>('/patient/bests');
  const before = useRef<number | null>(null);
  const began = useRef(0);
  const save = useAct((r: { seconds: number; score: number | null }) => api.post('/patient/activities', { kind: 'game', refId: game.id, ...r }));
  const seconds = () => Math.min(3600, Math.round((Date.now() - began.current) / 1000));
  const start = () => { began.current = Date.now(); before.current = bests.data?.find((b) => b.refId === game.id)?.best ?? null; setResult(null); setRound(round + 1); };
  const end = (r: Result) => { save.mutate({ seconds: seconds(), score: r.score }); setResult(r); };
  // The sand garden has no ending, so its time is saved on leaving.
  const calm = useRef(() => {});
  calm.current = () => { if (!game.scored && began.current && seconds() >= 20) save.mutate({ seconds: seconds(), score: null }); };
  useEffect(() => () => calm.current(), []);
  const Board = BOARDS[game.id]!;
  return (
    <div className="page">
      <div><Link to="/games" className="btn quiet sm" style={{ marginInlineStart: -14 }}><ArrowRight size={17} />بازی‌ها</Link><h1>{game.title}</h1><p className="muted" style={{ maxWidth: '62ch' }}>{game.how}</p></div>
      {round === 0 && <div className="card empty" style={{ paddingBlock: 60 }}><h2>آماده‌اید؟</h2><p>{fa(game.minutes)} دقیقه، بدون عجله.</p><button className="btn primary" onClick={start}><Play size={18} />شروع</button></div>}
      {round > 0 && !result && <Board key={round} onEnd={end} />}
      {result && <div className="card empty" style={{ paddingBlock: 50 }}><span className="muted">امتیاز شما</span><b style={{ font: '600 76px/1 var(--display)' }}>{fa(result.score)}</b><p>{result.text}{before.current !== null && result.score > before.current ? ' این بهترین امتیاز شما تا امروز است.' : ''}</p><div className="row"><button className="btn primary" onClick={start}>دوباره</button><Link className="btn" to="/games">بازی‌های دیگر</Link></div></div>}
    </div>
  );
}
