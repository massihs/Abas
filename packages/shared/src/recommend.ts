import type { ItemKind } from './content/catalog.ts';
import { partOfDay } from './time.ts';

export interface Recommendation { kind: ItemKind; refId: string; reason: string }
export interface MoodSignal { mood: number; energy: number; anxiety: number; sleepHours: number | null }

/** Simple, explainable rules. Every suggestion carries the reason shown to the patient. */
export function recommend(latest: MoodSignal | null, doneToday: string[], now: Date = new Date()): Recommendation[] {
  const out: Recommendation[] = [];
  const add = (kind: ItemKind, refId: string, reason: string) => {
    if (!doneToday.includes(refId) && !out.some((r) => r.refId === refId)) out.push({ kind, refId, reason });
  };
  const time = partOfDay(now);

  if (latest) {
    if (latest.mood <= 2) add('exercise', 'self-kindness', 'برای روزی که به خودتان سخت می‌گیرید');
    if (latest.anxiety >= 4) {
      add('exercise', 'long-exhale', 'چون اضطراب امروزتان بالاتر بوده است');
      add('exercise', 'grounding', 'برای برگشتن به لحظه‌ی حال');
      add('exercise', 'thought-record', 'برای نگاه دوباره به فکرهای نگران‌کننده');
    }
    if (latest.sleepHours !== null && latest.sleepHours < 6) add('audio', 'night-rain', 'چون دیشب کم خوابیده‌اید');
    if (latest.energy <= 2) add('exercise', 'small-step', 'یک قدم کوچک برای روزهای کم‌انرژی');
    if (latest.mood >= 4) add('exercise', 'gratitude', 'تا حال خوب امروز ثبت شود');
  }
  if (time === 'morning') add('exercise', 'coherent', 'شروعی آرام برای روز');
  if (time === 'noon') add('game', 'schulte', 'یک استراحت کوتاه برای تمرکز');
  if (time === 'evening') add('exercise', 'neck-release', 'برای رها کردن خستگی روز');
  if (time === 'night') add('exercise', 'body-scan', 'برای آماده شدن برای خواب');
  add('audio', 'santur-dawn', 'چند دقیقه گوش سپردن به نوایی آرام');
  add('exercise', 'mindful-five', 'پنج دقیقه حضور در لحظه');
  add('game', 'memory', 'تمرینی سبک برای حافظه');
  return out.slice(0, 3);
}
