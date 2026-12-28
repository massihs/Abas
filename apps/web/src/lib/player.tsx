import { AUDIO_TRACKS, type AudioLayer, type AudioTrack } from '@mindset/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.ts';
import { SoundEngine } from './engine.ts';

let engine: SoundEngine | null = null;
/** Created on first use, because browsers only allow sound after a tap. */
export function sound(): SoundEngine {
  engine ??= new SoundEngine();
  void engine.resume();
  return engine;
}

interface Player {
  track: AudioTrack | null; playing: boolean; elapsed: number; volume: number; sleepAt: number | null; mix: Partial<Record<AudioLayer['type'], number>>;
  play(id: string, queue?: string[]): void; toggle(): void; next(): void; close(): void; setVolume(v: number): void; setSleep(minutes: number | null): void;
  setMix(type: AudioLayer['type'], value: number): void;
}
const Context = createContext<Player | null>(null);
export const usePlayer = () => useContext(Context)!;

export function PlayerProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [track, setTrack] = useState<AudioTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [volume, setLevel] = useState(0.7);
  const [sleepAt, setSleepAt] = useState<number | null>(null);
  const [mix, setMixState] = useState<Player['mix']>({});
  const queue = useRef<string[]>([]);
  const stop = useRef<(() => void) | null>(null);
  const heard = useRef({ id: '', seconds: 0 });
  const layers = useRef(new Map<AudioLayer['type'], ReturnType<SoundEngine['mix']>>());

  const silence = useCallback(() => { stop.current?.(); stop.current = null; }, []);
  const record = useCallback(() => {
    const { id, seconds } = heard.current;
    heard.current = { id: '', seconds: 0 };
    if (seconds >= 60) void api.post('/patient/activities', { kind: 'audio', refId: id, seconds: Math.round(seconds) }).then(() => client.invalidateQueries()).catch(() => {});
  }, [client]);

  const play = useCallback((id: string, list?: string[]) => {
    const next = AUDIO_TRACKS.find((t) => t.id === id);
    if (!next) return;
    record();
    silence();
    if (list) queue.current = list;
    const s = sound();
    s.setVolume(volume);
    stop.current = s.play(next.layers);
    heard.current = { id, seconds: 0 };
    setTrack(next); setPlaying(true); setElapsed(0);
  }, [record, silence, volume]);
  const next = useCallback(() => {
    if (!track) return;
    const list = queue.current.length ? queue.current : AUDIO_TRACKS.map((t) => t.id);
    play(list[(list.indexOf(track.id) + 1) % list.length]!);
  }, [track, play]);
  const toggle = useCallback(() => {
    if (!track) return;
    if (playing) silence(); else stop.current = sound().play(track.layers, 1);
    setPlaying(!playing);
  }, [track, playing, silence]);
  const close = useCallback(() => { record(); silence(); setTrack(null); setPlaying(false); setSleepAt(null); }, [record, silence]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => { heard.current.seconds += 1; setElapsed((e) => e + 1); }, 1000);
    return () => clearInterval(t);
  }, [playing]);
  useEffect(() => { if (track && playing && elapsed >= track.minutes * 60) next(); }, [elapsed, track, playing, next]);
  useEffect(() => {
    if (sleepAt === null) return;
    const t = setTimeout(() => { layers.current.forEach((l) => l.stop()); layers.current.clear(); setMixState({}); close(); setSleepAt(null); }, Math.max(0, sleepAt - Date.now()));
    return () => clearTimeout(t);
  }, [sleepAt, close]);
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = track ? new MediaMetadata({ title: track.title, artist: 'MINDSET' }) : null;
    navigator.mediaSession.setActionHandler('play', toggle);
    navigator.mediaSession.setActionHandler('pause', toggle);
    navigator.mediaSession.setActionHandler('nexttrack', next);
  }, [track, toggle, next]);
  // Leaving the patient area (signing out) must not leave sound running.
  useEffect(() => () => { stop.current?.(); layers.current.forEach((l) => l.stop()); }, []);

  const value = useMemo<Player>(() => ({
    track, playing, elapsed, volume, sleepAt, mix, play, toggle, next, close,
    setVolume: (v) => { setLevel(v); sound().setVolume(v); },
    setSleep: (m) => setSleepAt(m === null ? null : Date.now() + m * 60_000),
    setMix: (type, v) => {
      const s = sound();
      s.setVolume(volume);
      const layer = layers.current.get(type);
      if (v <= 0) { layer?.stop(); layers.current.delete(type); } else if (layer) layer.set(v); else layers.current.set(type, s.mix(type, v));
      setMixState((m) => ({ ...m, [type]: v }));
    },
  }), [track, playing, elapsed, volume, sleepAt, mix, play, toggle, next, close]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
