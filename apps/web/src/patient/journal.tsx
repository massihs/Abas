import { dayOf, fmtRelativeDay, fmtTime, JOURNAL_PROMPTS, type JournalEntry, MOOD_LEVELS, MOODS, type MoodLevel, today, toJalali } from '@mindset/shared';
import { Lock, NotebookPen, Pencil, Plus, Search, Shuffle, Trash2, UsersRound } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../lib/api.ts';
import { useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { Confirm, cx, Empty, Field, Load, Modal, Switch } from '../ui/kit.tsx';
import { MoodTile } from '../ui/art.tsx';
import { Hero } from '../ui/hero.tsx';
import { Weather } from '../ui/weather.tsx';

export function Journal() {
  useTitle('دفترچه');
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<JournalEntry | 'new' | null>(params.has('new') ? 'new' : null);
  const [prompt, setPrompt] = useState(toJalali(today()).d % JOURNAL_PROMPTS.length);
  const [startWith, setStartWith] = useState('');
  const [search, setSearch] = useState('');
  const [removing, setRemoving] = useState<JournalEntry | null>(null);
  const q = useApi<JournalEntry[]>('/patient/journal');
  const remove = useAct((id: string) => api.del(`/patient/journal/${id}`), { done: 'نوشته حذف شد.', onDone: () => setRemoving(null) });
  const close = () => { setEditing(null); setStartWith(''); if (params.has('new')) setParams({}, { replace: true }); };
  return (
    <div className="page">
      <Hero view={{ hour: 'night', fx: ['stars', 'moon', 'kiosk', 'pool'], seed: 16 }} title="دفترچه" text="جای امنی برای فکرها. نوشته‌ها رمزنگاری می‌شوند و فقط خودتان آن‌ها را می‌بینید، مگر اینکه بخواهید با درمانگر در میان بگذارید."><button className="btn gold" onClick={() => setEditing('new')}><Plus size={18} />نوشته‌ی تازه</button></Hero>
      <section className="prompt"><h2>{JOURNAL_PROMPTS[prompt]}</h2><div className="row wrap"><button className="btn sm" onClick={() => setPrompt((prompt + 1) % JOURNAL_PROMPTS.length)}><Shuffle size={16} />پرسش دیگر</button><button className="btn primary" onClick={() => { setStartWith(JOURNAL_PROMPTS[prompt]!); setEditing('new'); }}>درباره‌اش بنویسید</button></div></section>
      <Load q={q}>{(all) => {
        const list = all.filter((e) => !search || `${e.title} ${e.body}`.includes(search));
        return (
          <>
            {all.length > 3 && <label className="row input" style={{ maxWidth: 360, background: 'var(--surface)' }}><Search size={18} className="faint" /><span className="sr">جست‌وجو در نوشته‌ها</span><input style={{ border: 0, background: 'none', outline: 0, width: '100%' }} placeholder="جست‌وجو در نوشته‌ها" value={search} onChange={(e) => setSearch(e.target.value)} /></label>}
            {list.length === 0 ? <Empty icon={<NotebookPen size={32} />} title={search ? 'چیزی پیدا نشد' : 'اولین صفحه خالی است'} text={search ? undefined : 'یک خط هم کافی است.'} /> : list.map((e) => (
              <article key={e.id} className="leaf"><div className="when">{e.mood && <span className="seal"><MoodTile level={e.mood} /></span>}<span>{fmtRelativeDay(dayOf(e.createdAt))}<br /> {fmtTime(e.createdAt)}</span></div><div className="card"><header><h3 className="grow">{e.title}</h3><div className="row" style={{ gap: 0 }}><span className={cx('chip', e.shared && 'teal')}>{e.shared ? <><UsersRound size={14} />با درمانگر</> : <><Lock size={14} />خصوصی</>}</span><button className="icon-btn" aria-label="ویرایش" onClick={() => setEditing(e)}><Pencil size={17} /></button><button className="icon-btn" aria-label="حذف" onClick={() => setRemoving(e)}><Trash2 size={17} /></button></div></header><p className="pre" style={{ maxWidth: '66ch', fontSize: 16, lineHeight: 2.15 }}>{e.body}</p></div></article>
            ))}
          </>
        );
      }}</Load>
      {editing && <Editor entry={editing === 'new' ? null : editing} title={startWith} onClose={close} />}
      {removing && <Confirm title="حذف نوشته" text="این نوشته برای همیشه پاک می‌شود و قابل بازگشت نیست." action="حذف نوشته" busy={remove.isPending} onConfirm={() => remove.mutate(removing.id)} onClose={() => setRemoving(null)} />}
    </div>
  );
}
function Editor({ entry, title: initial, onClose }: { entry: JournalEntry | null; title: string; onClose: () => void }) {
  const [title, setTitle] = useState(entry?.title ?? initial);
  const [body, setBody] = useState(entry?.body ?? '');
  const [mood, setMood] = useState<number | null>(entry?.mood ?? null);
  const [shared, setShared] = useState(entry?.shared ?? false);
  const [leaving, setLeaving] = useState(false);
  const save = useAct(() => (entry ? api.put(`/patient/journal/${entry.id}`, { title, body, mood, shared }) : api.post('/patient/journal', { title, body, mood, shared })), { done: 'ذخیره شد.', onDone: onClose });
  const dirty = body !== (entry?.body ?? '') || title !== (entry?.title ?? initial);
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate(); };
  if (leaving) return <Confirm title="بستن بدون ذخیره؟" text="آنچه نوشته‌اید هنوز ذخیره نشده است." action="بستن بدون ذخیره" onConfirm={onClose} onClose={() => setLeaving(false)} />;
  return (
    <Modal wide title={entry ? 'ویرایش نوشته' : 'نوشته‌ی تازه'} onClose={() => (dirty ? setLeaving(true) : onClose())}>
      <form className="form" onSubmit={submit}>
        <Field label="عنوان (اختیاری)"><input className="input" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="متن"><textarea className="input" required autoFocus maxLength={20000} style={{ minHeight: 240 }} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <div className="chips" role="group" aria-label="حال‌وهوا">{MOOD_LEVELS.map((m) => <button type="button" key={m} className={cx('chip', mood === m && 'on')} aria-pressed={mood === m} onClick={() => setMood(mood === m ? null : m)}><Weather level={m} size={24} />{MOODS[m as MoodLevel].weather}</button>)}</div>
        <Switch label="در میان گذاشتن با درمانگر" hint="هر زمان خواستید می‌توانید دوباره خصوصی‌اش کنید." checked={shared} onChange={setShared} />
        <button className="btn primary" disabled={!body.trim() || save.isPending}>ذخیره</button>
      </form>
    </Modal>
  );
}
