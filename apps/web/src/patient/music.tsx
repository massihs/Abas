import { AUDIO_TRACKS, fa, fmtDuration, MIXER, PLAYLISTS } from '@mindset/shared';
import { Moon, Pause, Play, SkipForward, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTitle } from '../lib/hooks.tsx';
import { usePlayer } from '../lib/player.tsx';
import { cx, Segmented } from '../ui/kit.tsx';

export const cover = (tint: number) => `radial-gradient(120% 130% at 85% 0%, hsl(${tint + 28} 62% 62%), transparent 58%), linear-gradient(160deg, hsl(${tint} 42% 34%), hsl(${tint - 26} 46% 22%))`;

export function Music() {
  useTitle('موسیقی و صدا');
  const p = usePlayer();
  const [params] = useSearchParams();
  const asked = AUDIO_TRACKS.find((t) => t.id === params.get('play'));
  const [list, setList] = useState(() => (asked ? PLAYLISTS.find((l) => l.tracks.includes(asked.id)) : null) ?? PLAYLISTS[0]!);
  return (
    <div className="page">
      <div className="page-head"><div><h1>موسیقی و صدا</h1><p>هر قطعه همان لحظه در دستگاه شما ساخته می‌شود و هیچ دو بار شنیدنی یکسان نیست.</p></div></div>
      {asked && p.track?.id !== asked.id && <div className="notice"><span className="grow">پیشنهاد برای شما: <b>{asked.title}</b>، {asked.summary}</span><button className="btn primary sm" onClick={() => p.play(asked.id, list.tracks)}><Play size={16} />پخش</button></div>}
      <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(46%, 170px), 1fr))' }}>{PLAYLISTS.map((l) => <button key={l.id} className="playlist" style={{ background: cover(l.tint) }} aria-pressed={l.id === list.id} onClick={() => setList(l)}><h3>{l.title}</h3><span className="small">{l.summary}</span></button>)}</div>
      <div className="cols">
        <section className="card"><header><h2>{list.title}</h2><button className="btn sm" onClick={() => p.play(list.tracks[0]!, list.tracks)}><Play size={16} />پخش همه</button></header>
          {list.tracks.map((id) => { const t = AUDIO_TRACKS.find((x) => x.id === id)!; const on = p.track?.id === id; return <button key={id} className={cx('track', on && 'on')} aria-label={`${on && p.playing ? 'توقف' : 'پخش'} ${t.title}`} onClick={() => (on ? p.toggle() : p.play(id, list.tracks))}><span className="disc" style={{ background: cover(t.tint) }}>{on && p.playing ? <Pause size={18} /> : <Play size={18} />}</span><span className="grow"><b>{t.title}</b><span className="small muted" style={{ display: 'block' }}>{t.summary}</span></span><span className="small faint">{fa(t.minutes)} دقیقه</span></button>; })}
        </section>
        <section className="card stack"><h2>صدای خودتان را بسازید</h2><p className="small muted">صداها را با هم یا همراه موسیقی ترکیب کنید.</p>
          {MIXER.map(({ type, label }) => <label key={type} className="row"><span style={{ width: 76 }}>{label}</span><input type="range" className="grow" min={0} max={1} step={0.05} value={p.mix[type] ?? 0} aria-valuetext={`${fa(Math.round((p.mix[type] ?? 0) * 100))} درصد`} onChange={(e) => p.setMix(type, Number(e.target.value))} /></label>)}
          {Object.values(p.mix).some((v) => v! > 0) && <button className="btn sm" onClick={() => MIXER.forEach((m) => p.setMix(m.type, 0))}>خاموش کردن همه</button>}
          <h3 className="row" style={{ marginTop: 10 }}><Moon size={18} />زمان‌سنج خواب</h3>
          <div><Segmented label="زمان‌سنج خواب" value={p.sleepAt === null ? 0 : -1} onChange={(m) => p.setSleep(m > 0 ? m : null)} items={[[0, 'خاموش'], [15, '۱۵'], [30, '۳۰'], [60, '۶۰ دقیقه']]} /></div>
          {p.sleepAt !== null && <p className="small muted">صدا تا حدود {fa(Math.max(1, Math.ceil((p.sleepAt - Date.now()) / 60_000)))} دقیقه‌ی دیگر خاموش می‌شود.</p>}
        </section>
      </div>
    </div>
  );
}
export function MiniPlayer() {
  const p = usePlayer();
  if (!p.track) return null;
  return (
    <div className="player" role="region" aria-label="پخش‌کننده"><span className="disc" style={{ background: cover(p.track.tint) }} /><div className="grow"><b className="clip" style={{ display: 'block', lineHeight: 1.6 }}>{p.track.title}</b><span className="small faint">{fmtDuration(p.elapsed)} از {fmtDuration(p.track.minutes * 60)}</span></div>
      <Volume2 size={17} className="faint" style={{ display: 'var(--vol, block)' }} /><input type="range" min={0} max={1} step={0.05} value={p.volume} aria-label="بلندی صدا" onChange={(e) => p.setVolume(Number(e.target.value))} />
      <button className="icon-btn" aria-label={p.playing ? 'توقف' : 'پخش'} onClick={p.toggle}>{p.playing ? <Pause size={21} /> : <Play size={21} />}</button><button className="icon-btn" aria-label="قطعه‌ی بعد" onClick={p.next}><SkipForward size={20} style={{ transform: 'scaleX(-1)' }} /></button><button className="icon-btn" aria-label="بستن پخش‌کننده" onClick={p.close}><X size={19} /></button></div>
  );
}
