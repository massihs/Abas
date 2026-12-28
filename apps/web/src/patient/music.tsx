import { AUDIO_TRACKS, fa, fmtDuration, MIXER, PLAYLISTS } from '@mindset/shared';
import { Moon, Pause, Play, SkipForward, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTitle } from '../lib/hooks.tsx';
import { usePlayer } from '../lib/player.tsx';
import { Cover, heard, listView, trackView } from '../ui/covers.tsx';
import { Hero } from '../ui/hero.tsx';
import { cx, Segmented } from '../ui/kit.tsx';

export function Music() {
  useTitle('موسیقی و صدا');
  const p = usePlayer();
  const [params] = useSearchParams();
  const asked = AUDIO_TRACKS.find((t) => t.id === params.get('play'));
  const [list, setList] = useState(() => (asked ? PLAYLISTS.find((l) => l.tracks.includes(asked.id)) : null) ?? PLAYLISTS[0]!);
  const added = MIXER.filter((m) => (p.mix[m.type] ?? 0) > 0);
  const base = p.track ? trackView(p.track) : { hour: 'dusk' as const, fx: ['kiosk' as const, 'pool' as const], seed: 12 };
  const view = { ...base, fx: [...new Set([...base.fx!, ...heard(added.map((m) => m.type))])] };
  return (
    <div className="page">
      <Hero view={view} fixed={!!p.track} title={p.track ? p.track.title : 'موسیقی و صدا'} text={p.track ? p.track.summary : 'هر قطعه همان لحظه در دستگاه شما ساخته می‌شود و هیچ دو بار شنیدنی یکسان نیست.'}>
        <button className="btn gold" onClick={() => (p.track ? p.toggle() : p.play((asked ?? { id: list.tracks[0]! }).id, list.tracks))}>{p.playing ? <Pause size={18} /> : <Play size={18} />}{p.playing ? 'مکث' : p.track ? 'ادامه' : 'شروع پخش'}</button>
      </Hero>
      {asked && p.track?.id !== asked.id && <div className="notice saffron"><span className="grow">پیشنهاد برای شما: <b>{asked.title}</b>، {asked.summary}</span><button className="btn primary sm" onClick={() => p.play(asked.id, list.tracks)}><Play size={16} />پخش</button></div>}
      <div className="lists">{PLAYLISTS.map((l) => <button key={l.id} className="playlist" aria-pressed={l.id === list.id} onClick={() => setList(l)}><Cover view={listView(l)} w={300} h={400} /><span><h3>{l.title}</h3><span className="small">{l.summary}</span></span></button>)}</div>
      <div className="cols">
        <div className="stack lg"><section className="card"><header><h2>{list.title}</h2><button className="btn sm" onClick={() => p.play(list.tracks[0]!, list.tracks)}><Play size={16} />پخش همه</button></header>
          {list.tracks.map((id) => { const t = AUDIO_TRACKS.find((x) => x.id === id)!; const on = p.track?.id === id; return <button key={id} className={cx('track', on && 'on')} aria-label={`${on && p.playing ? 'توقف' : 'پخش'} ${t.title}`} onClick={() => (on ? p.toggle() : p.play(id, list.tracks))}><span className="disc"><Cover view={trackView(t)} w={200} h={200} />{on && p.playing ? <Pause /> : <Play />}</span><span className="grow"><b>{t.title}</b><span className="small muted" style={{ display: 'block' }}>{t.summary}</span></span><span className="small faint">{fa(t.minutes)} دقیقه</span></button>; })}
        </section>
        <section className="card stack">
          <h2 className="row"><Moon size={22} />زمان‌سنج خواب</h2>
          <div><Segmented label="زمان‌سنج خواب" value={p.sleepAt === null ? 0 : -1} onChange={(m) => p.setSleep(m > 0 ? m : null)} items={[[0, 'خاموش'], [15, '۱۵'], [30, '۳۰'], [60, '۶۰ دقیقه']]} /></div>
          {p.sleepAt !== null && <p className="small muted">صدا تا حدود {fa(Math.max(1, Math.ceil((p.sleepAt - Date.now()) / 60_000)))} دقیقه‌ی دیگر خاموش می‌شود.</p>}
        </section></div>
        <section className="card stack"><h2>منظره‌ی خودتان را بسازید</h2><p className="small muted">هر صدایی که اضافه کنید، در تصویر بالای صفحه هم پیدا می‌شود.</p>
          {MIXER.map(({ type, label }) => <label key={type} className="mix"><span>{label}</span><input type="range" min={0} max={1} step={0.05} value={p.mix[type] ?? 0} aria-valuetext={`${fa(Math.round((p.mix[type] ?? 0) * 100))} درصد`} onChange={(e) => p.setMix(type, Number(e.target.value))} /></label>)}
          {added.length > 0 && <button className="btn sm" onClick={() => MIXER.forEach((m) => p.setMix(m.type, 0))}>خاموش کردن همه</button>}
        </section>
      </div>
    </div>
  );
}
export function MiniPlayer() {
  const p = usePlayer();
  if (!p.track) return null;
  return (
    <div className="player" role="region" aria-label="پخش‌کننده"><span className="disc"><Cover view={trackView(p.track)} w={200} h={200} /></span><div className="grow"><b className="clip" style={{ display: 'block', lineHeight: 1.6 }}>{p.track.title}</b><span className="small faint">{fmtDuration(p.elapsed)} از {fmtDuration(p.track.minutes * 60)}</span></div>
      <Volume2 size={17} className="faint vol" /><input type="range" min={0} max={1} step={0.05} value={p.volume} aria-label="بلندی صدا" onChange={(e) => p.setVolume(Number(e.target.value))} />
      <button className="icon-btn" aria-label={p.playing ? 'توقف' : 'پخش'} onClick={p.toggle}>{p.playing ? <Pause size={21} /> : <Play size={21} />}</button><button className="icon-btn" aria-label="قطعه‌ی بعد" onClick={p.next}><SkipForward size={20} style={{ transform: 'scaleX(-1)' }} /></button><button className="icon-btn" aria-label="بستن پخش‌کننده" onClick={p.close}><X size={19} /></button></div>
  );
}
