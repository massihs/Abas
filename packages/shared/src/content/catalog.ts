import { AUDIO_TRACKS } from './audio.ts';
import { EXERCISES } from './exercises.ts';
import { GAMES } from './games.ts';

/** What a task, activity or recommendation can point at. */
export type ItemKind = 'exercise' | 'game' | 'audio' | 'journal' | 'mood' | 'custom';
export const ITEM_KINDS: ItemKind[] = ['exercise', 'game', 'audio', 'journal', 'mood', 'custom'];
export const KIND_LABELS: Record<ItemKind, string> = {
  exercise: 'تمرین', game: 'بازی ذهنی', audio: 'موسیقی و صدا', journal: 'دفترچه', mood: 'ثبت حال', custom: 'کار دلخواه',
};

export function findItem(kind: ItemKind, refId: string | null): { title: string; minutes: number } | null {
  if (kind === 'exercise') return EXERCISES.find((e) => e.id === refId) ?? null;
  if (kind === 'game') return GAMES.find((g) => g.id === refId) ?? null;
  if (kind === 'audio') return AUDIO_TRACKS.find((t) => t.id === refId) ?? null;
  if (kind === 'journal') return { title: 'نوشتن در دفترچه', minutes: 10 };
  if (kind === 'mood') return { title: 'ثبت حال امروز', minutes: 1 };
  return null;
}

/** Where the patient app opens an item. */
export function itemPath(kind: ItemKind, refId: string | null): string | null {
  if (kind === 'exercise') return `/exercises/${refId}`;
  if (kind === 'game') return `/games/${refId}`;
  if (kind === 'audio') return `/music?play=${refId}`;
  if (kind === 'journal') return '/journal?new=1';
  if (kind === 'mood') return '/mood';
  return null;
}
