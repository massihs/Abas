import { EMOTION_IDS, type EmotionId, EMOTIONS, fa, MOOD_LEVELS, MOODS, type MoodLevel, PLEASANT, SCALE_LABELS, type TodayView } from '@mindset/shared';
import { type FormEvent, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { CrisisHelp } from '../shared/help.tsx';
import { cx, Load, Scale } from '../ui/kit.tsx';
import { MOOD_VIEWS, MoodWindow } from '../ui/art.tsx';
import { Hero, nowView } from '../ui/hero.tsx';

export function MoodPage() {
  useTitle('ثبت حال');
  const q = useApi<TodayView>('/patient/today');
  return <Load q={q}>{(v) => <Form key={v.mood ? 'edit' : 'new'} v={v} />}</Load>;
}

function Form({ v }: { v: TodayView }) {
  const [params] = useSearchParams();
  const asked = Number(params.get('level'));
  const [mood, setMood] = useState<MoodLevel | null>(MOOD_LEVELS.includes(asked as MoodLevel) ? (asked as MoodLevel) : ((v.mood?.mood as MoodLevel) ?? null));
  const [energy, setEnergy] = useState<number | null>(v.mood?.energy ?? null);
  const [anxiety, setAnxiety] = useState<number | null>(v.mood?.anxiety ?? null);
  const [sleep, setSleep] = useState<number | null>(v.mood ? v.mood.sleepHours : 7);
  const [emotions, setEmotions] = useState<EmotionId[]>(v.mood?.emotions ?? []);
  const [note, setNote] = useState(v.mood?.note ?? '');
  const [help, setHelp] = useState(false);
  const go = useNavigate();
  const save = useAct(() => api.put('/patient/moods/today', { mood, energy, anxiety, sleepHours: sleep, emotions, note }), { done: 'حال امروز ثبت شد.', onDone: () => void go('/') });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  const toggle = (id: EmotionId) => setEmotions((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const group = (title: string, ids: EmotionId[]) => <div className="stack sm"><span className="small muted">{title}</span><div className="chips">{ids.map((id) => <button type="button" key={id} className={cx('chip', emotions.includes(id) && 'on')} aria-pressed={emotions.includes(id)} onClick={() => toggle(id)}>{EMOTIONS[id]}</button>)}</div></div>;
  return (
    <form className="page narrow" onSubmit={submit}>
      <Hero size="tall" fixed={!!mood} view={mood ? MOOD_VIEWS[mood]! : nowView()} title={mood ? MOODS[mood].weather : 'هوای دلتان چطور است؟'} text={mood ? MOODS[mood].line : 'پاسخ درست و غلطی وجود ندارد.'}>
        <div className="moods" role="radiogroup" aria-label="حال امروز">{MOOD_LEVELS.map((m) => <button type="button" key={m} role="radio" aria-checked={mood === m} className="mood-btn" onClick={() => setMood(m)}><MoodWindow level={m} /><span>{MOODS[m].weather}</span></button>)}</div>
      </Hero>
      {mood === 1 && <div className="notice rose"><span className="grow">اگر امروز بیش از اندازه سنگین است، لازم نیست تنها بمانید.</span><button type="button" className="btn sm" onClick={() => setHelp(true)}>شماره‌های کمک</button></div>}
      <section className="card stack lg">
        <Scale label="انرژی" value={energy} onChange={setEnergy} labels={SCALE_LABELS} />
        <Scale label="اضطراب" value={anxiety} onChange={setAnxiety} labels={SCALE_LABELS} />
        <div><div className="row between"><label htmlFor="sleep"><b>خواب دیشب</b></label><span className="chip teal">{sleep === null ? 'ثبت نشده' : `${fa(sleep)} ساعت`}</span></div>
          <input id="sleep" type="range" min={0} max={14} step={0.5} value={sleep ?? 7} aria-valuetext={sleep === null ? 'ثبت نشده' : `${fa(sleep)} ساعت`} onChange={(e) => setSleep(Number(e.target.value))} />
          <label className="check small"><input type="checkbox" checked={sleep === null} onChange={(e) => setSleep(e.target.checked ? null : 7)} />یادم نیست</label></div>
      </section>
      <section className="card stack"><h2>چه احساس‌هایی همراهتان بود؟</h2>{group('خوشایند', PLEASANT)}{group('دشوار', EMOTION_IDS.filter((e) => !PLEASANT.includes(e)))}</section>
      <section className="card stack"><label className="stack" style={{ gap: 8 }}><h2>چیزی هست که بخواهید اضافه کنید؟</h2><textarea className="input" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="یک جمله هم کافی است" /></label>
        <p className="small faint">درمانگری که به او دسترسی داده‌اید این ثبت و یادداشت آن را می‌بیند. این خودارزیابی، تشخیص بالینی نیست.</p></section>
      <div className="row"><button className="btn primary" style={{ minWidth: 180 }} disabled={!mood || !energy || !anxiety || save.isPending}>ثبت حال امروز</button>{(!mood || !energy || !anxiety) && <span className="small muted">حال، انرژی و اضطراب را انتخاب کنید.</span>}</div>
      {help && <CrisisHelp onClose={() => setHelp(false)} />}
    </form>
  );
}
