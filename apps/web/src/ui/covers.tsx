import { type AudioLayer, type AudioTrack, EXERCISES, type Exercise, fa, type Playlist, AUDIO_TRACKS, type PodcastTopic } from '@mindset/shared';
import type { ReactNode } from 'react';
import { Face } from '../patient/games/psych.tsx';
import { type Effect, type Hour, Land, star, type View, Window } from './art.tsx';

/* Exercises: every practice is a place in the same country. */
const PLACES: Record<string, [Hour, Effect[]]> = {
  coherent: ['dawn', ['sea', 'birds']], 'long-exhale': ['dusk', ['sea']], box: ['day', ['sea', 'clouds', 'birds']], 'four-seven-eight': ['night', ['sea', 'stars', 'moon']],
  'mindful-five': ['sun', ['kiosk', 'pool', 'birds']], 'body-scan': ['mist', ['clouds']], 'self-kindness': ['spring', ['blossom', 'birds']],
  grounding: ['day', ['path', 'clouds']], 'thought-record': ['rain', ['clouds', 'rain']], 'control-circle': ['dusk', ['path', 'birds']], 'worry-box': ['storm', ['clouds', 'rain', 'bolt']],
  'muscle-release': ['desert', ['wind', 'bare']], 'neck-release': ['dawn', ['clouds', 'birds']],
  'name-emotion': ['spring', ['blossom', 'kiosk']], 'i-message': ['sun', ['blossom', 'path']], 'other-side': ['dusk', ['kiosk', 'pool']],
  gratitude: ['sun', ['blossom', 'birds']], 'small-step': ['dawn', ['path']], letter: ['night', ['stars', 'moon', 'kiosk', 'pool']],
};
export const exerciseView = (e: Exercise): View => { const [hour, fx] = PLACES[e.id] ?? ['dawn', ['clouds']]; return { hour, fx, seed: EXERCISES.indexOf(e) + 21 }; };
export const Cover = ({ view, w = 400, h = 300 }: { view: View; w?: number; h?: number }) => <Land hour={view.hour} fx={view.fx} seed={view.seed} peak={view.peak} w={w} h={h} />;

/* Music: the picture shows what you hear. */
const TRACK_HOURS: Record<string, Hour> = { 'santur-dawn': 'dawn', 'mahur-garden': 'spring', 'quiet-keys': 'mist', 'warm-horizon': 'dusk', 'night-rain': 'rain', caspian: 'day', 'desert-night': 'night', fireside: 'night', 'deep-hush': 'storm', 'study-stream': 'sun', bowls: 'desert', 'open-breath': 'day' };
const HEARD: Partial<Record<AudioLayer['type'], Effect[]>> = { rain: ['clouds', 'rain'], ocean: ['sea'], wind: ['wind'], stream: ['pool'], fire: ['fire'], crickets: ['stars', 'moon'], birds: ['birds'], santur: ['kiosk'], keys: ['clouds'] };
export const heard = (types: AudioLayer['type'][]) => [...new Set(types.flatMap((t) => HEARD[t] ?? []))];
export const trackView = (t: AudioTrack): View => ({ hour: TRACK_HOURS[t.id] ?? 'dusk', fx: heard(t.layers.map((l) => l.type)), seed: AUDIO_TRACKS.indexOf(t) + 61 });
const LISTS: Record<string, View> = { relax: { hour: 'spring', fx: ['kiosk', 'blossom'], seed: 5 }, sleep: { hour: 'night', fx: ['stars', 'moon'], seed: 8 }, focus: { hour: 'day', fx: ['clouds'], seed: 9 }, mindful: { hour: 'dusk', fx: ['kiosk', 'pool'], seed: 12 }, release: { hour: 'dawn', fx: ['sea', 'birds'], seed: 6 } };
export const listView = (l: Playlist): View => LISTS[l.id] ?? { hour: 'dusk', seed: 3 };

/* Podcasts: a window in a tiled wall for each subject. */
const TOPICS: Record<PodcastTopic, [string, string, View]> = {
  anxiety: ['#17897f', '#0d5f61', { hour: 'dawn', fx: ['clouds'], seed: 9 }], sleep: ['#25308f', '#4a5fd0', { hour: 'night', fx: ['stars', 'moon'], seed: 12 }], relationships: ['#c8324f', '#f4a02a', { hour: 'spring', fx: ['birds'], seed: 7 }],
  growth: ['#f0a51f', '#c8324f', { hour: 'day', fx: ['clouds', 'birds'], seed: 15 }], mind: ['#6a3a98', '#f0889c', { hour: 'dusk', fx: ['birds'], seed: 18 }],
};
export const topicView = (t: PodcastTopic) => TOPICS[t][2];
export function PodcastCover({ topic }: { topic: PodcastTopic }) {
  const [frame, tile, v] = TOPICS[topic];
  return <Window frame={frame} tile={tile}><Land hour={v.hour} fx={v.fx} seed={v.seed} peak={0.56} rise={1.3} w={168} h={250} /></Window>;
}

/* Games: flat posters, one idea each. */
const grid = (n: number, size: number, gap: number, cell: (i: number, x: number, y: number) => ReactNode) => { const all = n * size + (n - 1) * gap; return Array.from({ length: n * n }, (_, i) => cell(i, 200 - all / 2 + (i % n) * (size + gap), 150 - all / 2 + Math.floor(i / n) * (size + gap))); };
const word = (x: number, y: number, size: number, fill: string, text: string, weight = 850) => <text x={x} y={y} textAnchor="middle" fill={fill} style={{ font: `${weight} ${size}px var(--body)` }}>{text}</text>;
const face = (x: number, y: number, size: number, look: Parameters<typeof Face>[0]['look'], tone: number) => <svg x={x} y={y} width={size} height={size} viewBox="0 0 100 100"><Face look={look} tone={tone} size="100%" /></svg>;
const POSTERS: Record<string, [string, ReactNode]> = {
  'thought-traps': ['#6a3a98', <g key="a" fill="none" strokeLinecap="round" strokeLinejoin="round">{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${200 - 28 * (i + 0.6)} ${150 + 24 * (i + 0.6)}V${150 - 24 * (i + 0.6)}H${200 + 28 * (i + 0.6)}V${150 + 24 * (i + (i % 2 ? 0.6 : 0))}`} transform={i % 2 ? 'rotate(180 200 150)' : undefined} stroke={['#ffd45e', '#f0889c', '#fff', '#f0889c', '#8f5fc0'][i]} strokeWidth="11" />)}<path d="M186 150q8-11 14 0 7-11 15-2" stroke="#fff" strokeWidth="6" /></g>],
  faces: ['#17a398', <g key="a">{face(34, 92, 118, 'surprise', 2)}{face(248, 92, 118, 'sad', 1)}{face(118, 56, 166, 'calm', 0)}</g>],
  smile: ['#f4b02a', <g key="a">{grid(4, 54, 9, (i, x, y) => <g key={i}><rect x={x} y={y} width="54" height="54" rx="15" fill={i === 6 ? '#fff' : '#f9c763'} />{face(x + 5, y + 5, 44, i === 6 ? 'joy' : (['sad', 'anger', 'disgust'] as const)[(i * 7) % 3]!, i % 4)}</g>)}</g>],
  pause: ['#f7f1ff', <g key="a"><path d="M200 0h200v300H200z" fill="#c8324f" /><path d="M0 0h200v300H0z" fill="#0f6f63" /><path d="M100 226C40 206 40 118 134 74c18 88 2 140-34 152zm0 0c0-50 8-84 24-116" fill="#8fdca4" stroke="#0a4b45" strokeWidth="6" strokeLinecap="round" /><path d="M300 228c-50 0-54-50-26-80 2 16 10 20 16 20-6-44 14-66 24-86 6 28 46 44 36 92-6 34-24 54-50 54z" fill="#ff8a2a" /><path d="M302 228c-28 0-32-30-12-50 4 14 12 14 14 10 0-18 8-28 14-38 4 18 18 28 16 50-2 20-16 28-32 28z" fill="#ffd45e" /></g>],
  assertive: ['#2b3aa0', <g key="a"><path d="M42 92h104a20 20 0 0 1 20 20v44a20 20 0 0 1-20 20H88l-30 28v-28H42a20 20 0 0 1-20-20v-44a20 20 0 0 1 20-20z" fill="#7d8cf0" /><path d="M254 118l22-18 18 12 24-22 14 26 30-2-8 30 20 24-30 12 2 30-32-8-24 22-14-28-32 6 10-32-22-24 28-10z" fill="#ff6a5a" /><path d="M128 56h144a26 26 0 0 1 26 26v66a26 26 0 0 1-26 26h-58l-14 36-22-36h-50a26 26 0 0 1-26-26V82a26 26 0 0 1 26-26z" fill="#fff" /><path d="m168 116 22 22 44-46" fill="none" stroke="#17a398" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" /></g>],
  memory: ['#c8324f', <g key="a">{Array.from({ length: 8 }, (_, i) => { const x = 58 + (i % 4) * 74; const y = 78 + Math.floor(i / 4) * 76; const up = i === 1 || i === 6; return <g key={i}><rect x={x} y={y} width="64" height="66" rx="16" fill={up ? '#fff3dc' : '#8f1f3c'} /><path d={star(x + 32, y + 33, up ? 24 : 18)} fill={up ? '#17a398' : '#b52a48'} />{up && <path d={star(x + 32, y + 33, 11)} fill="#f4b02a" />}</g>; })}</g>],
  sequence: ['#131a5c', <g key="a">{grid(3, 66, 14, (i, x, y) => { const on = [6, 4, 2].indexOf(i); return <g key={i}>{on >= 0 && <circle cx={x + 33} cy={y + 33} r="52" fill="#ffd45e" opacity={0.1 + on * 0.07} />}<rect x={x} y={y} width="66" height="66" rx="18" fill={on >= 0 ? ['#a9803a', '#e2a935', '#ffd45e'][on] : '#2a349a'} /></g>; })}<path d="M124 226 276 74" stroke="#fff" strokeWidth="5" strokeDasharray="1 15" strokeLinecap="round" /></g>],
  schulte: ['#ffd45e', <g key="a">{grid(4, 50, 8, (i, x, y) => { const n = [7, 1, 12, 4, 10, 15, 2, 9, 5, 14, 8, 3, 11, 6, 16, 13][i]!; return <g key={i}><rect x={x} y={y} width="50" height="50" rx="14" fill={n < 4 ? '#2b3aa0' : '#fff'} />{word(x + 25, y + 34, 24, n < 4 ? '#fff' : '#2b3aa0', fa(n), 700)}</g>; })}</g>],
  stroop: ['#fff', <g key="a"><path d="M0 0h400v300H0z" fill="#fff" />{word(200, 122, 82, '#2b6cc4', 'سرخ', 900)}{word(118, 226, 62, '#d97a16', 'سبز', 900)}{word(290, 226, 62, '#c8374a', 'آبی', 900)}</g>],
  patterns: ['#0f8a80', <g key="a">{[[2, 78, 206], [4, 152, 164], [8, 232, 118]].map(([n, x, y], i) => <g key={n}><path d={star(x!, y!, 38 + i * 7)} fill={['#7fd0dd', '#ffd45e', '#fff'][i]} />{word(x!, y! + 12, 34 + i * 4, '#0a4b45', fa(n!))}</g>)}<path d={star(322, 78, 58)} fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="3 12" strokeLinecap="round" />{word(322, 98, 58, '#fff', '؟')}</g>],
  lanterns: ['#1a1450', <g key="a">{[[84, 96, 1], [168, 150, 0], [246, 84, 1], [326, 138, 1]].map(([x, y, on]) => <g key={x} transform={`translate(${x} ${y})`}><path d={`M0-${y! + 4}V-44`} stroke="#5b53b0" strokeWidth="4" />{on ? <circle r="66" cy="10" fill="#ffb93d" opacity=".16" /> : null}<path d="M-14-44h28v9h-28z" fill="#c8324f" /><path d="M-22-35h44c14 24 14 66 0 90h-44c-14-24-14-66 0-90z" fill={on ? '#ffc24b' : '#3a348c'} /><path d="M-7-35C-13-8-13 28-7 55M7-35C13-8 13 28 7 55" fill="none" stroke={on ? '#e58a1f' : '#524ba8'} strokeWidth="4" /><path d="M-14 55h28v9h-28zM-2 64h4v24h-4z" fill="#c8324f" /></g>)}</g>],
  sand: ['#eebf86', <g key="a" fill="none" stroke="#c98d50" strokeWidth="5">{[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx="262" cy="136" rx={62 + i * 24} ry={42 + i * 22} opacity={1 - i * 0.1} />)}{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M-10 ${226 + i * 17}c70-34 130 26 210 0s140-24 220 4`} />)}<path d="M206 142c0-32 24-50 56-50s60 20 58 46-26 42-60 42-54-12-54-38z" fill="#4a4f86" stroke="none" /><path d="M206 142c0-32 24-50 56-50 10 0 18 2 26 5-34 4-54 24-52 70-18-6-30-12-30-25z" fill="#6f76b4" stroke="none" /><path d="M92 128c0-16 12-24 28-24s28 9 28 22-12 20-28 20-28-6-28-18z" fill="#c8324f" stroke="none" /></g>],
};
export function GameArt({ id }: { id: string }) {
  const [ground, art] = POSTERS[id]!;
  return <svg className="land" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h400v300H0z" fill={ground} />{art}</svg>;
}
