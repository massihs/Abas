import { type Exercise, EXERCISE_CATEGORIES, type ExerciseCategory, EXERCISES, fa, fmtDuration, type Prompt } from '@mindset/shared';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useTitle } from '../lib/hooks.tsx';
import { sound, usePlayer } from '../lib/player.tsx';
import { Cover, exerciseView } from '../ui/covers.tsx';
import { Hero, Scene } from '../ui/hero.tsx';
import { cx } from '../ui/kit.tsx';

export function Exercises() {
  useTitle('تمرین‌ها');
  const [cat, setCat] = useState<ExerciseCategory | 'all'>('all');
  const list = EXERCISES.filter((e) => cat === 'all' || e.category === cat);
  return (
    <div className="page">
      <Hero view={{ hour: 'dawn', fx: ['sea', 'birds'], seed: 2 }} title="تمرین‌ها" text="کوتاه و ساده. هر زمان خواستید می‌توانید مکث کنید یا کنار بگذارید." />
      <div className="chips scroll"><button className={cx('chip', cat === 'all' && 'on')} aria-pressed={cat === 'all'} onClick={() => setCat('all')}>همه</button>{(Object.keys(EXERCISE_CATEGORIES) as ExerciseCategory[]).map((c) => <button key={c} className={cx('chip', cat === c && 'on')} aria-pressed={cat === c} onClick={() => setCat(c)}>{EXERCISE_CATEGORIES[c]}</button>)}</div>
      <div className="tiles">{list.map((e, i) => { const lead = i === 0 && cat === 'all'; return <Link key={e.id} to={`/exercises/${e.id}`} className={cx('tile', lead && 'lead')}><span className="pic"><Cover view={exerciseView(e)} w={lead ? 600 : 400} /><span className="tag">{fa(e.minutes)} دقیقه</span></span><span><h3>{e.title}</h3><p>{lead ? e.about : e.summary}</p><span className="meta">{EXERCISE_CATEGORIES[e.category]}</span></span></Link>; })}</div>
      <p className="small faint">این تمرین‌ها جایگزین درمان نیستند. اگر تمرینی حالتان را بدتر کرد، آن را متوقف کنید و در جلسه درباره‌اش بگویید.</p>
    </div>
  );
}

export function ExercisePage() {
  const exercise = EXERCISES.find((e) => e.id === useParams().id);
  useTitle(exercise?.title ?? 'تمرین');
  if (!exercise) return <Navigate to="/exercises" replace />;
  return (
    <div className="page" key={exercise.id}>
      <Hero view={exerciseView(exercise)} back={['/exercises', 'تمرین‌ها']} title={exercise.title} text={exercise.about} />
      {exercise.body.type === 'reflect' ? <Reflect exercise={exercise} body={exercise.body} /> : <Timed exercise={exercise} />}
    </div>
  );
}

interface Beat { text: string; seconds: number; size?: 0 | 1 }
/** Breathing and guided practices share one clock: a list of beats played in order. */
function Timed({ exercise }: { exercise: Exercise }) {
  const body = exercise.body as Exclude<Exercise['body'], { type: 'reflect' }>;
  const breathing = body.type === 'breath';
  const [minutes, setMinutes] = useState(exercise.minutes);
  const cycle = breathing ? body.phases.reduce((n, p) => n + p.seconds, 0) : 0;
  const rounds = breathing ? Math.max(1, Math.round((minutes * 60) / cycle)) : 1;
  const beats: Beat[] = breathing ? Array.from({ length: rounds }, () => body.phases.map((p) => ({ text: p.label, seconds: p.seconds, size: p.size }))).flat() : body.steps;
  const total = beats.reduce((n, b) => n + b.seconds, 0);

  const [state, setState] = useState<'ready' | 'on' | 'paused' | 'done'>('ready');
  const [elapsed, setElapsed] = useState(0);
  const [chime, setChime] = useState(true);
  const player = usePlayer();
  const ownsMusic = useRef(false);
  const started = useRef(0);
  const finish = useAct((seconds: number) => api.post('/patient/activities', { kind: 'exercise', refId: exercise.id, seconds }), { done: 'تمرین ثبت شد.' });

  let index = 0;
  let before = 0;
  while (index < beats.length - 1 && before + beats[index]!.seconds <= elapsed) before += beats[index++]!.seconds;
  const beat = beats[index]!;

  useEffect(() => {
    if (state !== 'on') return;
    started.current = performance.now() - elapsed * 1000;
    const t = setInterval(() => setElapsed(Math.min(total, (performance.now() - started.current) / 1000)), 200);
    const lock = navigator.wakeLock?.request('screen').catch(() => null);
    return () => { clearInterval(t); void lock?.then((l) => l?.release()); };
    // eslint-disable-next-line -- the clock restarts only when play state changes
  }, [state, total]);
  useEffect(() => { if (state === 'on' && chime && (!breathing || beat.text === 'دم')) sound().bell(breathing ? 0.07 : 0.16); }, [index, state]); // eslint-disable-line
  const close = player.close;
  useEffect(() => {
    if (state !== 'on' || elapsed < total) return;
    setState('done');
    finish.mutate(Math.round(total));
    if (ownsMusic.current) close();
  }, [elapsed, state, total]); // eslint-disable-line
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => () => { if (ownsMusic.current) closeRef.current(); }, []);

  const start = () => {
    sound();
    if (!breathing && body.audio && !player.track) { player.play(body.audio, [body.audio]); ownsMusic.current = true; }
    setElapsed(0); setState('on');
  };
  const stopEarly = () => { if (elapsed >= 30) finish.mutate(Math.round(elapsed)); if (ownsMusic.current) player.close(); setState('done'); };
  const left = Math.ceil(before + beat.seconds - elapsed);
  return (
    <section className="stage" aria-live="off">
      <Scene view={{ ...exerciseView(exercise), fx: [...exerciseView(exercise).fx!, 'nodisc'] }} peak={0.5} />
      {state === 'ready' && (
        <>
          <p className="guide-text" style={{ minHeight: 0 }}>{breathing ? body.phases.map((p) => `${p.label} ${fa(p.seconds)}`).join('، ') : exercise.summary}</p>
          {breathing ? <div className="row wrap" style={{ justifyContent: 'center' }}>{[2, 3, 5, 10].map((m) => <button key={m} className={cx('btn sm', minutes === m && 'primary')} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{fa(m)} دقیقه</button>)}</div> : <span>{fmtDuration(total)}</span>}
          <button className="btn primary" onClick={start}><Play size={18} />شروع</button>
        </>
      )}
      {(state === 'on' || state === 'paused') && (
        <>
          {breathing ? (
            <div className="orb"><i className={cx('halo', beat.size === 1 && 'on')} style={{ transitionDuration: `${beat.seconds}s` }} /><i className={cx(beat.size === 1 && 'on')} style={{ transitionDuration: `${beat.seconds}s` }} /><b>{beat.text}<small>{fa(left)}</small></b></div>
          ) : <p className="guide-text" key={index} aria-live="polite">{beat.text}</p>}
          <div className="row"><button className="btn primary" onClick={() => setState(state === 'on' ? 'paused' : 'on')}>{state === 'on' ? <><Pause size={18} />مکث</> : <><Play size={18} />ادامه</>}</button><button className="btn" onClick={stopEarly}>پایان</button><button className="btn" aria-pressed={chime} aria-label="صدای زنگ" onClick={() => setChime(!chime)}>{chime ? <Volume2 size={18} /> : <VolumeX size={18} />}</button></div>
          <span className="small">{fmtDuration(total - elapsed)} مانده</span>
        </>
      )}
      {state === 'done' && <><p className="guide-text" style={{ minHeight: 0 }}>همین چند دقیقه برای خودتان بود.</p><div className="row wrap" style={{ justifyContent: 'center' }}><button className="btn" onClick={start}>دوباره</button><Link className="btn primary" to="/">بازگشت به امروز</Link></div></>}
    </section>
  );
}

function Reflect({ exercise, body }: { exercise: Exercise; body: Extract<Exercise['body'], { type: 'reflect' }> }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>(() => body.prompts.map(() => ''));
  const [shared, setShared] = useState(false);
  const began = useRef(Date.now());
  const go = useNavigate();
  const save = useAct(async () => {
    const text = body.prompts.map((p, i) => (answers[i] ? `${p.q}\n${p.type === 'scale' ? `${answers[i]} از ۵` : answers[i]}` : '')).filter(Boolean).join('\n\n');
    await api.post('/patient/journal', { title: exercise.title, body: text, shared });
    await api.post('/patient/activities', { kind: 'exercise', refId: exercise.id, seconds: Math.min(3600, Math.round((Date.now() - began.current) / 1000)) });
  }, { done: 'در دفترچه‌ی شما ذخیره شد.', onDone: () => void go('/journal') });
  const last = step === body.prompts.length;
  const prompt = body.prompts[step];
  const set = (v: string) => setAnswers((a) => a.map((x, i) => (i === step ? v : x)));
  const next = (e: FormEvent) => { e.preventDefault(); if (last) save.mutate(); else setStep(step + 1); };
  return (
    <form className="card stack lg" style={{ maxWidth: 760, width: '100%', marginInline: 'auto', padding: 'clamp(22px, 4vw, 44px)' }} onSubmit={next}>
      <div className="meter" role="progressbar" aria-label="پیشرفت" aria-valuenow={step} aria-valuemax={body.prompts.length}><i style={{ width: `${(step / body.prompts.length) * 100}%` }} /></div>
      {prompt ? <PromptInput key={step} prompt={prompt} value={answers[step]!} onChange={set} /> : (
        <div className="stack"><h2>{body.closing}</h2><label className="check"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} /><span>با درمانگرم در میان بگذار<span className="small muted" style={{ display: 'block' }}>در غیر این صورت فقط خودتان آن را می‌بینید.</span></span></label></div>
      )}
      <div className="row"><button className="btn primary" disabled={save.isPending || (last && !answers.some(Boolean))}>{last ? 'ذخیره در دفترچه' : answers[step] ? 'بعدی' : 'رد شدن'}</button>{step > 0 && <button type="button" className="btn quiet" onClick={() => setStep(step - 1)}>قبلی</button>}</div>
    </form>
  );
}
function PromptInput({ prompt, value, onChange }: { prompt: Prompt; value: string; onChange: (v: string) => void }) {
  if (prompt.type === 'text') return <label className="stack" style={{ gap: 8 }}><h2>{prompt.q}</h2>{prompt.hint && <span className="muted small">{prompt.hint}</span>}<textarea className="input" autoFocus maxLength={3000} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
  const options = prompt.type === 'choice' ? prompt.options : ['۱', '۲', '۳', '۴', '۵'];
  return (
    <div className="stack" role="radiogroup" aria-label={prompt.q}><h2>{prompt.q}</h2>
      {prompt.type === 'choice' ? <div className="chips">{options.map((o) => <button type="button" role="radio" aria-checked={value === o} key={o} className={cx('chip', value === o && 'on')} onClick={() => onChange(o)}>{o}</button>)}</div>
        : <div className="scale"><div className="dots">{options.map((o) => <button type="button" role="radio" aria-checked={value === o} key={o} onClick={() => onChange(o)}>{o}</button>)}</div><div className="row between small faint"><span>{prompt.low}</span><span>{prompt.high}</span></div></div>}
    </div>
  );
}
