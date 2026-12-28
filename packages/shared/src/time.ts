import * as jalaali from 'jalaali-js';
import { fa } from './digits.ts';

/**
 * Calendar days are plain 'YYYY-MM-DD' Gregorian strings that mean a day in Iran.
 * They are only turned into Jalali for display. Iran dropped daylight saving in 1401,
 * so the offset is fixed.
 */
export type Day = string;

const OFFSET_MIN = 210;
const DAY_MS = 86_400_000;

export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;
export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;
export const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'] as const;

const utc = (day: Day) => new Date(`${day}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export const dayOf = (at: Date | string): Day => iso(new Date(new Date(at).getTime() + OFFSET_MIN * 60_000));
export const today = (now: Date = new Date()): Day => dayOf(now);
export const addDays = (day: Day, n: number): Day => iso(new Date(utc(day).getTime() + n * DAY_MS));
export const diffDays = (a: Day, b: Day): number => Math.round((utc(a).getTime() - utc(b).getTime()) / DAY_MS);
/** 0 = Saturday … 6 = Friday */
export const weekdayOf = (day: Day): number => (utc(day).getUTCDay() + 1) % 7;
export const startOfWeek = (day: Day): Day => addDays(day, -weekdayOf(day));

export function dayRange(from: Day, to: Day): Day[] {
  const n = diffDays(to, from);
  return n < 0 ? [] : Array.from({ length: n + 1 }, (_, i) => addDays(from, i));
}

/** Minutes since midnight, Iran time. */
export function minutesOf(at: Date | string): number {
  const d = new Date(new Date(at).getTime() + OFFSET_MIN * 60_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
/** The instant at which a day in Iran reaches the given minute. */
export const instant = (day: Day, minutes = 0): Date => new Date(utc(day).getTime() + (minutes - OFFSET_MIN) * 60_000);

export interface JalaliDate { y: number; m: number; d: number }
export function toJalali(day: Day): JalaliDate {
  const [gy, gm, gd] = day.split('-').map(Number) as [number, number, number];
  const j = jalaali.toJalaali(gy, gm, gd);
  return { y: j.jy, m: j.jm, d: j.jd };
}
export function fromJalali({ y, m, d }: JalaliDate): Day {
  const g = jalaali.toGregorian(y, m, d);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}
export const monthLength = (y: number, m: number) => jalaali.jalaaliMonthLength(y, m);
export const startOfMonth = (day: Day): Day => fromJalali({ ...toJalali(day), d: 1 });
export function endOfMonth(day: Day): Day {
  const j = toJalali(day);
  return fromJalali({ ...j, d: monthLength(j.y, j.m) });
}
export function shiftMonth({ y, m }: { y: number; m: number }, by: number): { y: number; m: number } {
  const n = y * 12 + (m - 1) + by;
  return { y: Math.floor(n / 12), m: (n % 12) + 1 };
}

/** ۷ دی */
export function fmtDayMonth(day: Day): string {
  const j = toJalali(day);
  return `${fa(j.d)} ${MONTHS[j.m - 1]}`;
}
/** ۷ دی ۱۴۰۵ */
export const fmtDate = (day: Day) => `${fmtDayMonth(day)} ${fa(toJalali(day).y)}`;
/** دوشنبه ۷ دی */
export const fmtWeekdayDate = (day: Day) => `${WEEKDAYS[weekdayOf(day)]} ${fmtDayMonth(day)}`;
/** ۱۴۰۵/۱۰/۰۷ */
export function fmtNumeric(day: Day): string {
  const j = toJalali(day);
  return fa(`${j.y}/${String(j.m).padStart(2, '0')}/${String(j.d).padStart(2, '0')}`);
}
export const fmtMinutes = (min: number) =>
  fa(`${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
export const fmtTime = (at: Date | string) => fmtMinutes(minutesOf(at));

export function fmtRelativeDay(day: Day, base: Day = today()): string {
  const n = diffDays(day, base);
  if (n === 0) return 'امروز';
  if (n === 1) return 'فردا';
  if (n === -1) return 'دیروز';
  if (n > 1 && n < 7) return WEEKDAYS[weekdayOf(day)]!;
  if (n < 0 && n > -7) return `${fa(-n)} روز پیش`;
  return toJalali(day).y === toJalali(base).y ? fmtDayMonth(day) : fmtDate(day);
}

export function fmtAgo(at: Date | string, now: Date = new Date()): string {
  const min = Math.floor((now.getTime() - new Date(at).getTime()) / 60_000);
  if (min < 1) return 'همین حالا';
  if (min < 60) return `${fa(min)} دقیقه پیش`;
  if (dayOf(at) === today(now)) return `${fa(Math.floor(min / 60))} ساعت پیش`;
  return `${fmtRelativeDay(dayOf(at), today(now))}، ${fmtTime(at)}`;
}

export function partOfDay(now: Date = new Date()): 'morning' | 'noon' | 'evening' | 'night' {
  const h = Math.floor(minutesOf(now) / 60);
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 16) return 'noon';
  if (h >= 16 && h < 20) return 'evening';
  return 'night';
}
