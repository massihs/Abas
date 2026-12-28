import { fa, fmtDate, dayOf, fmtDuration, type Podcast, PODCAST_TOPICS, type PodcastTopic } from '@mindset/shared';
import { Check, FileText, Headphones, Pause, Pencil, Play, Plus, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { API, api } from '../lib/api.ts';
import { useAct, useApi, useTitle, useUser } from '../lib/hooks.tsx';
import { PodcastCover, topicView } from '../ui/covers.tsx';
import { Hero } from '../ui/hero.tsx';
import { Confirm, cx, Empty, Field, Load, Modal, Name, Switch } from '../ui/kit.tsx';

const minutes = (p: Podcast) => (p.hasAudio ? `${fa(Math.max(1, Math.round(p.seconds / 60)))} دقیقه` : 'نسخه‌ی متنی');

export function Podcasts() {
  useTitle('پادکست');
  const therapist = useUser().role === 'therapist';
  const [topic, setTopic] = useState<PodcastTopic | 'all'>('all');
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [removing, setRemoving] = useState<Podcast | null>(null);
  const q = useApi<Podcast[]>('/podcasts');
  const remove = useAct((id: string) => api.del(`/podcasts/${id}`), { done: 'قسمت حذف شد.', onDone: () => setRemoving(null) });
  return (
    <div className="page">
      <Hero view={{ hour: 'spring', fx: ['blossom', 'kiosk', 'birds'], seed: 31 }} title="پادکست" text={therapist ? 'قسمت‌هایی که منتشر می‌کنید برای همه‌ی مراجعان دیده می‌شود. پیش‌نویس‌ها فقط نزد شما می‌مانند.' : 'گفت‌وگوهای کوتاه درباره‌ی ذهن، احساس و رابطه‌ها.'}>{therapist && <button className="btn gold" onClick={() => setEditing('new')}><Plus size={18} />قسمت تازه</button>}</Hero>
      <div className="chips scroll"><button className={cx('chip', topic === 'all' && 'on')} aria-pressed={topic === 'all'} onClick={() => setTopic('all')}>همه</button>{(Object.keys(PODCAST_TOPICS) as PodcastTopic[]).map((t) => <button key={t} className={cx('chip', topic === t && 'on')} aria-pressed={topic === t} onClick={() => setTopic(t)}>{PODCAST_TOPICS[t]}</button>)}</div>
      <Load q={q}>{(all) => {
        const list = all.filter((p) => topic === 'all' || p.topic === topic);
        if (!list.length) return <Empty icon={<Headphones size={32} />} title="هنوز قسمتی در این بخش نیست" />;
        return <div className="tiles one" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 215px), 1fr))' }}>{list.map((p) => (
          <article key={p.id} className="tile">
            <Link to={`/podcasts/${p.id}`}><span className="pic" style={{ display: 'block', aspectRatio: '1' }}><PodcastCover topic={p.topic} /></span><h3>{p.title}</h3><p>{p.summary}</p></Link>
            <div className="meta"><span>{minutes(p)}{p.done ? '، شنیده‌شده' : p.position > 5 && p.seconds ? `، ${fmtDuration(Math.max(0, p.seconds - p.position))} مانده` : ''}</span>{p.mine ? <span className="row" style={{ gap: 0 }}>{!p.published && <span className="chip saffron">پیش‌نویس</span>}<button className="icon-btn" aria-label={`ویرایش ${p.title}`} onClick={() => setEditing(p.id)}><Pencil size={16} /></button><button className="icon-btn" aria-label={`حذف ${p.title}`} onClick={() => setRemoving(p)}><Trash2 size={16} /></button></span> : <span>{PODCAST_TOPICS[p.topic]}</span>}</div>
          </article>
        ))}</div>;
      }}</Load>
      {editing && <Editor id={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {removing && <Confirm title="حذف قسمت" text={`«${removing.title}» و فایل صوتی آن برای همیشه پاک می‌شود.`} action="حذف قسمت" busy={remove.isPending} onConfirm={() => remove.mutate(removing.id)} onClose={() => setRemoving(null)} />}
    </div>
  );
}

export function PodcastPage({ onPlay }: { onPlay?: () => void }) {
  const q = useApi<Podcast>(`/podcasts/${useParams().id}`);
  useTitle(q.data?.title ?? 'پادکست');
  return (
    <div className="page"><Load q={q}>{(p) => (
      <>
        <Hero view={{ ...topicView(p.topic), fx: ['bare', 'nodisc', 'stars'] }} back={['/podcasts', 'پادکست']} title={p.title} text={p.summary} aside={<span className="episode"><PodcastCover topic={p.topic} /></span>}><p className="small">{PODCAST_TOPICS[p.topic]}، با <Name>{p.therapistName}</Name>، {fmtDate(dayOf(p.createdAt))}</p></Hero>
        {p.hasAudio ? <AudioPlayer p={p} onPlay={onPlay} /> : <><p className="notice"><FileText size={18} />این قسمت فعلاً فقط به‌صورت متن منتشر شده است.</p>{p.transcript && <Transcript text={p.transcript} />}</>}
        {!p.hasAudio && !p.done && <MarkRead p={p} />}
      </>
    )}</Load></div>
  );
}
function MarkRead({ p }: { p: Podcast }) {
  const go = useNavigate();
  const patient = useUser().role === 'patient';
  const act = useAct(() => api.put(`/podcasts/${p.id}/progress`, { seconds: 0, done: true }), { done: 'ثبت شد.', onDone: () => void go('/podcasts') });
  return patient ? <div><button className="btn" disabled={act.isPending} onClick={() => act.mutate()}><Check size={18} />خواندم</button></div> : null;
}

const Transcript = ({ text }: { text: string }) => <section className="card"><header><h2>متن قسمت</h2></header><p className="pre" style={{ maxWidth: '66ch', fontSize: 17, lineHeight: 2.25 }}>{text}</p></section>;
/** The sentence being spoken stands out; tapping any sentence moves the voice there. */
function FollowText({ cues, text, at, playing, onSeek }: { cues: [number, string][]; text: string; at: number; playing: boolean; onSeek: (t: number) => void }) {
  const now = cues.findLastIndex(([start]) => start <= at + 0.15);
  // What is written but not spoken, such as the note that the voice is synthetic.
  const note = text.slice(0, Math.max(0, text.indexOf(cues[0]![1]))).trim();
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(0); // when the listener last scrolled the text themselves
  const hold = () => { touched.current = Date.now(); };
  useEffect(() => {
    const el = box.current!;
    const line = el.children[now] as HTMLElement | undefined;
    if (!playing || !line || Date.now() - touched.current < 6000) return;
    // Only the text moves. The page, and the pause button on it, stay where they are.
    el.scrollTo({ top: line.offsetTop - (el.clientHeight - line.offsetHeight) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [now, playing]);
  return <section className="card"><h2>متن قسمت</h2>{note && <p className="small" style={{ fontWeight: 600 }}>{note}</p>}<p className="small muted" style={{ marginBottom: 12 }}>برای شنیدن از هر جمله، آن را لمس کنید.</p><div className="said-text" ref={box} onWheel={hold} onTouchMove={hold}>{cues.map(([start, said], i) => <button key={start} aria-current={i === now} className={i < now ? 'past' : undefined} onClick={() => onSeek(start)}>{said}</button>)}</div></section>;
}

function AudioPlayer({ p, onPlay }: { p: Podcast; onPlay?: () => void }) {
  const patient = useUser().role === 'patient';
  const audio = useRef<HTMLAudioElement>(null);
  const [at, setAt] = useState(p.done ? 0 : p.position);
  const [length, setLength] = useState(p.seconds);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [failed, setFailed] = useState(false);
  const saved = useRef(at);
  const save = (done = false) => {
    const now = Math.floor(audio.current?.currentTime ?? saved.current);
    if (!patient || (!done && Math.abs(now - saved.current) < 3)) return;
    saved.current = now;
    void api.put(`/podcasts/${p.id}/progress`, { seconds: done ? 0 : now, done }).catch(() => {});
  };
  useEffect(() => {
    const el = audio.current!;
    return () => {
      const now = Math.floor(el.currentTime);
      if (patient && Math.abs(now - saved.current) >= 3) void api.put(`/podcasts/${p.id}/progress`, { seconds: now, done: false }).catch(() => {});
      el.pause();
    };
  }, [p.id, patient]);
  const seek = (t: number) => { const el = audio.current!; el.currentTime = Math.min(length || t, Math.max(0, t)); setAt(el.currentTime); };
  const toggle = () => { const el = audio.current!; if (el.paused) { onPlay?.(); void el.play().catch(() => setFailed(true)); } else el.pause(); };
  return (
    <>
    <section className="listen stack" aria-label="پخش‌کننده‌ی پادکست">
      <audio ref={audio} src={`${API}/podcasts/${p.id}/audio`} preload="metadata" onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration); if (at > 0) e.currentTarget.currentTime = at; }} onError={() => setFailed(true)}
        onTimeUpdate={(e) => { setAt(e.currentTarget.currentTime); if (e.currentTarget.currentTime - saved.current > 15) save(); }} onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); save(); }} onEnded={() => save(true)} />
      <input type="range" aria-label="جای پخش" min={0} max={Math.max(1, Math.floor(length))} value={Math.floor(at)} aria-valuetext={fmtDuration(at)} onChange={(e) => seek(Number(e.target.value))} />
      <div className="row between small muted"><span>{fmtDuration(at)}</span><span>{fmtDuration(length)}</span></div>
      <div className="row" style={{ justifyContent: 'center', gap: 16 }}>
        <button className="icon-btn" aria-label="۱۵ ثانیه عقب" onClick={() => seek(at - 15)}><RotateCw size={22} /></button>
        <button className="btn primary" style={{ width: 76, height: 76, padding: 0 }} aria-label={playing ? 'توقف' : 'پخش'} onClick={toggle}>{playing ? <Pause size={26} /> : <Play size={26} />}</button>
        <button className="icon-btn" aria-label="۱۵ ثانیه جلو" onClick={() => seek(at + 15)}><RotateCcw size={22} /></button>
        <button className="chip" aria-label={`سرعت پخش ${fa(rate)}`} onClick={() => { const next = { 1: 1.25, 1.25: 1.5, 1.5: 0.75 }[rate] ?? 1; setRate(next); audio.current!.playbackRate = next; }}>{fa(rate)}×</button>
      </div>
      {failed && <p className="small" style={{ color: '#ffb1bf' }}>فایل صوتی باز نشد. صفحه را دوباره باز کنید.</p>}
    </section>
    {p.cues ? <FollowText cues={p.cues} text={p.transcript} at={at} playing={playing} onSeek={(t) => { seek(t); if (!playing) toggle(); }} /> : p.transcript && <Transcript text={p.transcript} />}
    </>
  );
}

const readLength = (file: File) => new Promise<number>((done) => {
  const probe = new Audio(URL.createObjectURL(file));
  const end = (n: number) => { URL.revokeObjectURL(probe.src); done(Number.isFinite(n) ? Math.round(n) : 0); };
  probe.onloadedmetadata = () => end(probe.duration);
  probe.onerror = () => end(0);
});
function Editor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useApi<Podcast>(id ? `/podcasts/${id}` : null);
  return <Modal wide title={id ? 'ویرایش قسمت' : 'قسمت تازه'} onClose={onClose}>{id ? <Load q={q}>{(p) => <EditorForm p={p} onClose={onClose} />}</Load> : <EditorForm p={null} onClose={onClose} />}</Modal>;
}
function EditorForm({ p, onClose }: { p: Podcast | null; onClose: () => void }) {
  const [f, setF] = useState({ title: p?.title ?? '', summary: p?.summary ?? '', topic: p?.topic ?? ('anxiety' as PodcastTopic), transcript: p?.transcript ?? '', published: p?.published ?? true });
  const [file, setFile] = useState<File | null>(null);
  const id = useRef(p?.id);
  const save = useAct(async () => {
    // Upload before publishing, so listeners never meet an episode without its sound.
    const ready = { ...f, published: f.published && (!file || !!p?.published) };
    if (id.current) await api.put(`/podcasts/${id.current}`, ready); else id.current = (await api.post<{ id: string }>('/podcasts', ready)).id;
    if (!file) return;
    await api.upload(`/podcasts/${id.current}/audio?seconds=${await readLength(file)}`, file);
    if (f.published && !ready.published) await api.put(`/podcasts/${id.current}`, f);
  }, { done: 'قسمت ذخیره شد.', onDone: onClose });
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  const empty = !file && !p?.hasAudio && !f.transcript.trim();
  return (
    <form className="form" onSubmit={submit}>
      <div className="two"><Field label="عنوان"><input className="input" required maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="موضوع"><select className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value as PodcastTopic })}>{(Object.keys(PODCAST_TOPICS) as PodcastTopic[]).map((t) => <option key={t} value={t}>{PODCAST_TOPICS[t]}</option>)}</select></Field></div>
      <Field label="معرفی کوتاه"><input className="input" maxLength={500} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} /></Field>
      <Field label="فایل صوتی" hint={p?.hasAudio && !file ? 'این قسمت فایل صوتی دارد؛ با انتخاب فایل تازه جایگزین می‌شود.' : 'حداکثر ۱۵۰ مگابایت'}><span className="input row"><Headphones size={18} className="faint" /><span className="grow clip">{file ? file.name : 'انتخاب فایل از دستگاه'}</span><input className="sr" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></span></Field>
      <Field label="متن قسمت" hint="برای کسانی که خواندن را ترجیح می‌دهند یا شنوایی محدودی دارند."><textarea className="input" maxLength={100000} style={{ minHeight: 190 }} value={f.transcript} onChange={(e) => setF({ ...f, transcript: e.target.value })} /></Field>
      <Switch label="انتشار برای مراجعان" checked={f.published} onChange={(published) => setF({ ...f, published })} />
      <button className="btn primary" disabled={save.isPending || !f.title.trim() || (f.published && empty)}>{save.isPending ? 'در حال ذخیره…' : 'ذخیره‌ی قسمت'}</button>
    </form>
  );
}
