export type AudioLayer =
  | { type: 'rain' | 'ocean' | 'wind' | 'stream' | 'fire' | 'crickets' | 'birds' | 'brown'; gain: number }
  | { type: 'pad'; gain: number; root: number; chords: number[][]; bar: number }
  | { type: 'santur' | 'keys' | 'bowl'; gain: number; root: number; scale: number[]; pace: number };

/** Every track is generated live in the browser from layers, so none needs a licence or a download. */
export interface AudioTrack { id: string; title: string; summary: string; minutes: number; tint: number; layers: AudioLayer[] }
export interface Playlist { id: string; title: string; summary: string; tint: number; tracks: string[] }

// Semitones from the root; 1.5 and 8.5 are the quarter tones of Shur.
const SHUR = [0, 1.5, 3, 5, 7, 8, 10];
const MAHUR = [0, 2, 4, 5, 7, 9, 11];
const PENTA = [0, 2, 4, 7, 9];

export const AUDIO_TRACKS: AudioTrack[] = [
  { id: 'santur-dawn', title: 'سنتور سپیده‌دم', summary: 'زخمه‌های آرام سنتور بر بستری گرم', minutes: 12, tint: 38,
    layers: [{ type: 'santur', gain: 0.5, root: 220, scale: SHUR, pace: 1.5 }, { type: 'pad', gain: 0.22, root: 110, chords: [[0, 7, 12], [-2, 5, 10], [0, 5, 12]], bar: 12 }] },
  { id: 'mahur-garden', title: 'باغ ماهور', summary: 'نوایی روشن با آواز پرندگان', minutes: 12, tint: 95,
    layers: [{ type: 'santur', gain: 0.42, root: 196, scale: MAHUR, pace: 1.8 }, { type: 'birds', gain: 0.18 }, { type: 'stream', gain: 0.14 }] },
  { id: 'quiet-keys', title: 'کلیدهای آهسته', summary: 'پیانویی نرم با فاصله‌های بلند', minutes: 15, tint: 210,
    layers: [{ type: 'keys', gain: 0.45, root: 174.6, scale: PENTA, pace: 2.6 }, { type: 'pad', gain: 0.25, root: 87.3, chords: [[0, 7, 16], [-3, 4, 12], [-5, 4, 11], [-7, 0, 9]], bar: 14 }] },
  { id: 'warm-horizon', title: 'افق گرم', summary: 'هارمونی‌های کشیده و بی‌عجله', minutes: 20, tint: 20,
    layers: [{ type: 'pad', gain: 0.5, root: 98, chords: [[0, 7, 12, 16], [-3, 4, 12, 16], [-7, 0, 9, 12], [-5, 2, 11, 14]], bar: 16 }] },
  { id: 'night-rain', title: 'باران شب', summary: 'باران یکنواخت پشت پنجره', minutes: 45, tint: 225,
    layers: [{ type: 'rain', gain: 0.55 }, { type: 'brown', gain: 0.18 }] },
  { id: 'caspian', title: 'موج‌های خزر', summary: 'رفت‌وآمد آرام موج', minutes: 45, tint: 195,
    layers: [{ type: 'ocean', gain: 0.7 }] },
  { id: 'desert-night', title: 'شب کویر', summary: 'جیرجیرک‌ها و باد دوردست', minutes: 45, tint: 255,
    layers: [{ type: 'crickets', gain: 0.12 }, { type: 'wind', gain: 0.4 }] },
  { id: 'fireside', title: 'کنار آتش', summary: 'ترق‌تروق هیزم در شبی خنک', minutes: 30, tint: 22,
    layers: [{ type: 'fire', gain: 0.55 }, { type: 'wind', gain: 0.12 }] },
  { id: 'deep-hush', title: 'همهمه‌ی ژرف', summary: 'صدای پس‌زمینه‌ی یکنواخت برای تمرکز', minutes: 60, tint: 280,
    layers: [{ type: 'brown', gain: 0.6 }] },
  { id: 'study-stream', title: 'جویبار و نت‌ها', summary: 'آب روان با نت‌های پراکنده', minutes: 30, tint: 175,
    layers: [{ type: 'stream', gain: 0.35 }, { type: 'keys', gain: 0.25, root: 196, scale: PENTA, pace: 3.4 }] },
  { id: 'bowls', title: 'کاسه‌های آوازخوان', summary: 'طنین‌هایی برای بازگشت به نفس', minutes: 15, tint: 50,
    layers: [{ type: 'bowl', gain: 0.5, root: 136.1, scale: [0, 7, 12, 15.9], pace: 9 }, { type: 'pad', gain: 0.12, root: 68, chords: [[0, 12]], bar: 20 }] },
  { id: 'open-breath', title: 'نفس باز', summary: 'باد ملایم و هارمونی روشن', minutes: 15, tint: 160,
    layers: [{ type: 'wind', gain: 0.3 }, { type: 'pad', gain: 0.38, root: 130.8, chords: [[0, 7, 14], [-5, 2, 9], [-3, 4, 12]], bar: 12 }] },
];

export const PLAYLISTS: Playlist[] = [
  { id: 'relax', title: 'آرامش', summary: 'برای آهسته کردن روز', tint: 170, tracks: ['santur-dawn', 'warm-horizon', 'quiet-keys', 'mahur-garden'] },
  { id: 'sleep', title: 'خواب', summary: 'صداهایی یکنواخت برای شب', tint: 230, tracks: ['night-rain', 'caspian', 'desert-night', 'warm-horizon'] },
  { id: 'focus', title: 'تمرکز', summary: 'پس‌زمینه‌ای بی‌مزاحمت برای کار', tint: 200, tracks: ['deep-hush', 'study-stream', 'quiet-keys'] },
  { id: 'mindful', title: 'ذهن‌آگاهی', summary: 'همراه مراقبه و سکوت', tint: 45, tracks: ['bowls', 'open-breath', 'santur-dawn'] },
  { id: 'release', title: 'رهایی از تنش', summary: 'صدای طبیعت برای نفس تازه', tint: 20, tracks: ['caspian', 'fireside', 'mahur-garden', 'night-rain'] },
];

export const MIXER = [
  { type: 'rain', label: 'باران' }, { type: 'ocean', label: 'موج دریا' }, { type: 'wind', label: 'باد' },
  { type: 'stream', label: 'جویبار' }, { type: 'fire', label: 'آتش' }, { type: 'crickets', label: 'جیرجیرک' },
  { type: 'birds', label: 'پرندگان' }, { type: 'brown', label: 'همهمه' },
] as const;
