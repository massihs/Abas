import { fa, fmtDuration } from '@mindset/shared';
import { Flame, Leaf, Lightbulb } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTick } from '../../lib/hooks.tsx';
import { cx } from '../../ui/kit.tsx';
import type { Board, Result } from '../games.tsx';
import { clamp, columns, int, shuffle } from './util.ts';

interface Question { ask: ReactNode; options: string[]; answer: string; why: string }
function Quiz({ questions, onEnd, praise }: { questions: Question[]; onEnd: (r: Result) => void; praise: (right: number, all: number) => string }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const q = questions[at]!;
  const next = () => {
    if (at + 1 === questions.length) return onEnd({ score: clamp((right / questions.length) * 100), text: praise(right, questions.length) });
    setAt(at + 1); setPicked(null);
  };
  return (
    <div className="card stack lg" style={{ maxWidth: 680, width: '100%', marginInline: 'auto' }}>
      <div className="hud"><span><b>{fa(at + 1)}</b> از {fa(questions.length)}</span><span>درست: <b>{fa(right)}</b></span></div>
      {q.ask}
      <div className="stack sm">{q.options.map((o) => <button key={o} className="pick" disabled={picked !== null} style={{ opacity: 1, ...(picked && o === q.answer ? { borderColor: 'var(--primary)', background: 'var(--primary-soft)' } : picked === o ? { borderColor: 'var(--rose)', background: 'var(--rose-soft)' } : {}) }} onClick={() => { setPicked(o); if (o === q.answer) setRight(right + 1); }}><span className="grow">{o}</span>{picked && o === q.answer && <span className="small">پاسخ</span>}</button>)}</div>
      {picked && <div className="stack" role="status"><p className="notice"><Lightbulb size={18} /><span>{q.why}</span></p><div><button className="btn primary" autoFocus onClick={next}>{at + 1 === questions.length ? 'پایان' : 'بعدی'}</button></div></div>}
    </div>
  );
}

const TRAPS = {
  mind: ['ذهن‌خوانی', 'فرض می‌کنیم می‌دانیم دیگران چه فکری می‌کنند.'], doom: ['فاجعه‌سازی', 'بدترین احتمال را قطعی می‌بینیم.'], all: ['همه یا هیچ', 'میان عالی و افتضاح جایی نمی‌بینیم.'],
  always: ['تعمیم افراطی', 'از یک اتفاق، قانونی همیشگی می‌سازیم.'], self: ['شخصی‌سازی', 'مسئولیت چیزی را که در دست ما نیست گردن می‌گیریم.'], should: ['بایدها', 'با قانون‌های سخت‌گیرانه به خودمان فشار می‌آوریم.'],
  feel: ['استدلال احساسی', 'چون چیزی را حس می‌کنیم، آن را واقعیت می‌دانیم.'], filter: ['فیلتر منفی', 'فقط بخش ناخوشایند را می‌بینیم و بقیه را کنار می‌گذاریم.'],
} as const;
const THOUGHTS: [string, keyof typeof TRAPS][] = [
  ['«سلامم را سرد جواب داد؛ حتماً از من خوشش نمی‌آید.»', 'mind'], ['«در جلسه ساکت بودند. مطمئنم فکر می‌کنند کارم را بلد نیستم.»', 'mind'], ['«اگر این امتحان را خراب کنم، زندگی‌ام نابود می‌شود.»', 'doom'], ['«قلبم تند می‌زند؛ حتماً اتفاق وحشتناکی می‌افتد.»', 'doom'],
  ['«یا گزارش بی‌نقص می‌شود یا اصلاً ارزشی ندارد.»', 'all'], ['«یک روز ورزش نکردم؛ کل برنامه‌ام بر باد رفت.»', 'all'], ['«این بار هم نشد. من هیچ‌وقت موفق نمی‌شوم.»', 'always'], ['«یکی به من دروغ گفت؛ به هیچ‌کس نمی‌شود اعتماد کرد.»', 'always'],
  ['«مهمان‌ها زود رفتند؛ تقصیر من بود که خوش نگذشت.»', 'self'], ['«همکارم امروز ناراحت است؛ حتماً من کاری کرده‌ام.»', 'self'], ['«باید همیشه قوی باشم و هیچ‌وقت خسته نشوم.»', 'should'], ['«نباید از این موضوع کوچک ناراحت می‌شدم.»', 'should'],
  ['«احساس بی‌ارزشی می‌کنم، پس واقعاً بی‌ارزشم.»', 'feel'], ['«می‌ترسم، پس حتماً این کار خطرناک است.»', 'feel'], ['«ده نفر تعریف کردند، ولی من فقط به همان یک انتقاد فکر می‌کنم.»', 'filter'], ['«کل سفر خوب بود، اما چیزی که یادم مانده همان ترافیک است.»', 'filter'],
];
export const ThoughtTraps: Board = ({ onEnd }) => {
  const [questions] = useState(() => shuffle(Object.keys(TRAPS) as (keyof typeof TRAPS)[]).map((key): Question => {
    const thought = shuffle(THOUGHTS.filter((t) => t[1] === key))[0]![0];
    const others = shuffle(Object.keys(TRAPS) as (keyof typeof TRAPS)[]).filter((k) => k !== key).slice(0, 3);
    return { ask: <h2 style={{ textAlign: 'center' }}>{thought}</h2>, options: shuffle([key, ...others]).map((k) => TRAPS[k][0]), answer: TRAPS[key][0], why: `${TRAPS[key][0]}: ${TRAPS[key][1]}` };
  }));
  return <Quiz questions={questions} onEnd={onEnd} praise={(r, n) => `${fa(r)} تله از ${fa(n)} تله را شناختید. شناختن تله، نیمی از راه بیرون آمدن از آن است.`} />;
};

type Look = 'joy' | 'sad' | 'anger' | 'fear' | 'surprise' | 'calm' | 'disgust';
const LOOKS: Record<Look, { name: string; why: string; brow: [string, string]; eye: number; mouth: ReactNode }> = (() => {
  const line = (d: string, fill = 'none') => <path d={d} fill={fill} stroke="#3a2a22" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />;
  return {
    joy: { name: 'شادی', why: 'گوشه‌های لب بالا رفته و چشم‌ها کمی جمع شده‌اند.', brow: ['M27 35q8-6 16-2', 'M57 33q8-4 16 2'], eye: 3.4, mouth: line('M32 62q18 19 36 0q-18 5-36 0z', '#fff') },
    sad: { name: 'غم', why: 'گوشه‌ی داخلی ابروها بالا آمده و لب‌ها رو به پایین‌اند.', brow: ['M27 38q8-3 15-8', 'M58 30q7 5 15 8'], eye: 3.6, mouth: line('M36 72q14-11 28 0') },
    anger: { name: 'خشم', why: 'ابروها پایین و به هم نزدیک شده‌اند و لب‌ها فشرده‌اند.', brow: ['M27 31l17 9', 'M73 31l-17 9'], eye: 3.6, mouth: line('M36 69q14-5 28 0') },
    fear: { name: 'ترس', why: 'چشم‌ها گشاد، ابروها بالا و لب‌ها کشیده شده‌اند.', brow: ['M26 30q9-6 17-5', 'M57 25q8-1 17 5'], eye: 6.6, mouth: line('M34 69q16-9 32 0q-16 7-32 0z', '#fff') },
    surprise: { name: 'تعجب', why: 'ابروها بالا رفته و دهان گرد و باز شده است.', brow: ['M27 27q8-9 16-3', 'M57 24q8-6 16 3'], eye: 6, mouth: <ellipse cx="50" cy="69" rx="7.5" ry="10" fill="#5b3030" stroke="#3a2a22" strokeWidth="3" /> },
    calm: { name: 'آرامش', why: 'ماهیچه‌های صورت رها هستند و لبخند محوی دیده می‌شود.', brow: ['M27 34q8-4 16-1', 'M57 33q8-3 16 1'], eye: 0, mouth: line('M39 66q11 6 22 0') },
    disgust: { name: 'انزجار', why: 'لب بالا کج شده و چشم‌ها تنگ شده‌اند.', brow: ['M27 35l16 3', 'M73 31l-16 6'], eye: 2.4, mouth: line('M35 71q9-9 17-3q8 4 14-6') },
  };
})();
const SKINS = ['#f3cfae', '#e2b48d', '#c98f66', '#f7dcc4'];
const HAIRS = ['#2e2320', '#5a3a28', '#70767c', '#8a5a34'];
function Face({ look, tone, size = 190 }: { look: Look; tone: number; size?: number | string }) {
  const f = LOOKS[look];
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size }} role="img" aria-label="یک چهره">
      <circle cx="50" cy="47" r="42" fill={HAIRS[tone % 4]} /><path d="M50 17c23 0 32 15 32 34 0 24-14 40-32 40S18 75 18 51c0-19 9-34 32-34z" fill={SKINS[tone % 4]} />
      {f.brow.map((d) => <path key={d} d={d} fill="none" stroke={HAIRS[tone % 4]} strokeWidth="3.6" strokeLinecap="round" />)}
      {[35, 65].map((x) => f.eye === 0 ? <path key={x} d={`M${x - 6} 45q6 5 12 0`} fill="none" stroke="#3a2a22" strokeWidth="3" strokeLinecap="round" /> : <g key={x}><ellipse cx={x} cy="45" rx="7.4" ry={Math.max(3.4, f.eye + 1.2)} fill="#fff" /><circle cx={x} cy="45" r={Math.min(f.eye, 3.7)} fill="#2b2220" /></g>)}
      <path d="M50 49l-3 8h5" fill="none" stroke="#0003" strokeWidth="2.4" strokeLinecap="round" />{f.mouth}
    </svg>
  );
}
export const Faces: Board = ({ onEnd }) => {
  const [questions] = useState(() => shuffle([...(Object.keys(LOOKS) as Look[]), shuffle(['sad', 'fear', 'disgust'] as Look[])[0]!]).map((look): Question => ({
    ask: <div style={{ display: 'grid', placeItems: 'center' }}><Face look={look} tone={int(0, 3)} /></div>, answer: LOOKS[look].name, why: LOOKS[look].why,
    options: shuffle([look, ...shuffle((Object.keys(LOOKS) as Look[]).filter((l) => l !== look)).slice(0, 3)]).map((l) => LOOKS[l].name),
  })));
  return <Quiz questions={questions} onEnd={onEnd} praise={(r, n) => `${fa(r)} چهره از ${fa(n)} چهره را درست خواندید. در زندگی واقعی، پرسیدن مطمئن‌تر از حدس زدن است.`} />;
};

const SMILE_ROUNDS = 12;
export const Smile: Board = ({ onEnd }) => {
  const crowd = () => { const at = int(0, 15); return Array.from({ length: 16 }, (_, i) => ({ look: (i === at ? 'joy' : shuffle(['anger', 'sad', 'disgust'] as Look[])[0]!) as Look, tone: int(0, 3) })); };
  const [faces, setFaces] = useState(crowd);
  const [round, setRound] = useState(0);
  const [miss, setMiss] = useState<number | null>(null);
  const misses = useRef(0);
  const start = useRef(Date.now());
  useTick(500);
  const press = (i: number) => {
    if (faces[i]!.look !== 'joy') { misses.current++; setMiss(i); setTimeout(() => setMiss(null), 300); return; }
    if (round + 1 < SMILE_ROUNDS) { setRound(round + 1); setFaces(crowd()); return; }
    const each = (Date.now() - start.current) / 1000 / SMILE_ROUNDS;
    onEnd({ score: clamp(115 - each * 15 - misses.current * 3), text: `هر لبخند را به‌طور میانگین در ${fa(Number(each.toFixed(1)))} ثانیه پیدا کردید.` });
  };
  return <div className="stack"><div className="hud"><span>لبخند <b>{fa(round + 1)}</b> از {fa(SMILE_ROUNDS)}</span><span>زمان: <b>{fmtDuration((Date.now() - start.current) / 1000)}</b></span></div><div className="board" style={columns(4)}>{faces.map((f, i) => <button key={`${round}-${i}`} className={cx('cell', miss === i && 'wrong')} aria-label={LOOKS[f.look].name} onClick={() => press(i)}><Face look={f.look} tone={f.tone} size="86%" /></button>)}</div></div>;
};

const PAUSE_TRIALS = 30;
/** Go/no-go: about three in ten signals ask the player to hold back. */
export const Pause: Board = ({ onEnd }) => {
  const [trials] = useState(() => { const t = shuffle(Array.from({ length: PAUSE_TRIALS }, (_, i) => i < 9)); if (t[0]) t.push(t.shift()!); return t; });
  const [at, setAt] = useState(-1);
  const [shown, setShown] = useState(false);
  const [note, setNote] = useState('آماده باشید…');
  const stats = useRef({ go: 0, held: 0, times: [] as number[], pressed: false, since: 0 });
  useEffect(() => {
    const s = stats.current;
    if (at === -1) { const t = setTimeout(() => setAt(0), 1200); return () => clearTimeout(t); }
    if (at === PAUSE_TRIALS) {
      const ms = s.times.length ? Math.round(s.times.reduce((a, b) => a + b, 0) / s.times.length) : 0;
      onEnd({ score: clamp((s.go / 21) * 50 + (s.held / 9) * 50), text: `${fa(s.held)} بار از ${fa(9)} بار توانستید دست نگه دارید.${ms ? ` میانگین واکنش: ${fa(ms)} هزارم ثانیه.` : ''}` });
      return;
    }
    s.pressed = false; s.since = performance.now();
    setShown(true); setNote('');
    const hide = setTimeout(() => { setShown(false); if (trials[at] && !s.pressed) { s.held++; setNote('خوب دست نگه داشتید'); } }, 900);
    const next = setTimeout(() => setAt(at + 1), 900 + int(350, 700));
    return () => { clearTimeout(hide); clearTimeout(next); };
  }, [at]); // eslint-disable-line -- one timer chain per signal
  const hit = () => {
    const s = stats.current;
    if (!shown || s.pressed) return;
    s.pressed = true;
    if (trials[at]) setNote('این بار باید صبر می‌کردید');
    else { s.go++; s.times.push(performance.now() - s.since); setNote('آفرین'); }
    setShown(false);
  };
  return (
    <div className="stack"><div className="hud"><span>نشانه <b>{fa(Math.min(PAUSE_TRIALS, Math.max(1, at + 1)))}</b> از {fa(PAUSE_TRIALS)}</span></div>
      <button className="card" style={{ display: 'grid', placeItems: 'center', height: 330, width: '100%', maxWidth: 520, marginInline: 'auto', touchAction: 'manipulation' }} onPointerDown={hit} onKeyDown={(e) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); hit(); } }} autoFocus aria-label={shown ? (trials[at] ? 'آتش، صبر کنید' : 'برگ، لمس کنید') : 'منتظر نشانه'}>
        {shown ? (trials[at] ? <Flame size={150} color="#d4572f" fill="#f3b848" strokeWidth={1.4} /> : <Leaf size={150} color="#23703f" fill="#7cc08f" strokeWidth={1.4} />) : <span className="muted">{note || '+'}</span>}
      </button></div>
  );
};

const SCENES: { scene: string; good: string; passive: string; harsh: string; why: string }[] = [
  { scene: 'همکارتان باز هم کارش را آخر وقت به شما می‌سپارد.', good: 'امروز نمی‌توانم. اگر فردا صبح بگویی، می‌توانیم درباره‌اش صحبت کنیم.', passive: 'باشه… اشکالی ندارد، انجامش می‌دهم.', harsh: 'تو همیشه از زیر کار درمی‌روی!', why: 'نه گفتن روشن، همراه با پیشنهادی ممکن.' },
  { scene: 'دوستی وسط حرفتان مدام به گوشی‌اش نگاه می‌کند.', good: 'وقتی حرف می‌زنم و گوشی دستت است، حس می‌کنم شنیده نمی‌شوم. می‌شود کنارش بگذاری؟', passive: 'هیچی، مهم نبود. ولش کن.', harsh: 'با تو حرف زدن وقت تلف کردن است.', why: 'رفتار مشخص، احساس من، و یک درخواست روشن.' },
  { scene: 'در رستوران غذای اشتباهی برایتان آورده‌اند.', good: 'ببخشید، سفارش من این نبود. لطفاً عوضش می‌کنید؟', passive: 'چیزی نمی‌گویم و همان را می‌خورم.', harsh: 'اینجا هیچ‌کس کارش را بلد نیست!', why: 'درخواست حق خود، بدون حمله به شخص.' },
  { scene: 'یکی از بستگان جلوی جمع درباره‌ی وزن شما نظر می‌دهد.', good: 'درباره‌ی ظاهرم راحت نیستم صحبت کنیم. موضوع را عوض کنیم.', passive: 'می‌خندم و وانمود می‌کنم ناراحت نشده‌ام.', harsh: 'اول یک نگاه به خودت بینداز.', why: 'مرزی کوتاه و محکم، بدون توضیح اضافه.' },
  { scene: 'مدیرتان از گزارش شما انتقاد می‌کند.', good: 'ممنون که گفتید. می‌شود بگویید کدام بخش بیشتر نیاز به تغییر دارد؟', passive: 'حق با شماست، من همیشه خراب می‌کنم.', harsh: 'اگر بهتر بلدید، خودتان بنویسید.', why: 'جدا کردن انتقاد از ارزش خود و خواستن بازخورد مشخص.' },
  { scene: 'دوستتان پولی را که قرض گرفته پس نداده است.', good: 'پولی که ماه پیش قرض دادم لازمم شده. تا آخر هفته می‌توانی برگردانی؟', passive: 'رویم نمی‌شود بگویم؛ شاید خودش یادش بیاید.', harsh: 'دیگر به آدم بدقولی مثل تو اعتماد نمی‌کنم.', why: 'یادآوری مستقیم همراه با زمانی مشخص.' },
  { scene: 'همسرتان بدون هماهنگی مهمان دعوت کرده است.', good: 'دوست دارم پیش از دعوت با من هماهنگ کنی، چون برای آماده شدن وقت لازم دارم.', passive: 'هرچه تو بگویی. نظر من که مهم نیست.', harsh: 'تو اصلاً برای من احترام قائل نیستی!', why: 'گفتن نیاز به‌جای برچسب زدن به نیت طرف مقابل.' },
];
export const Assertive: Board = ({ onEnd }) => {
  const [questions] = useState(() => shuffle(SCENES).map((s): Question => ({ ask: <h2 style={{ textAlign: 'center' }}>{s.scene}</h2>, options: shuffle([s.good, s.passive, s.harsh]), answer: s.good, why: s.why })));
  return <Quiz questions={questions} onEnd={onEnd} praise={(r, n) => `در ${fa(r)} موقعیت از ${fa(n)} موقعیت پاسخ قاطعانه را پیدا کردید. یکی را این هفته امتحان کنید.`} />;
};
