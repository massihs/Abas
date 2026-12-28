import { addDays, type Day, instant, weekdayOf } from './time.ts';

export interface AvailabilityRule { weekday: number; startMin: number; endMin: number }
export interface Busy { startsAt: Date | string; endsAt: Date | string }

export const SESSION_GAP_MIN = 10;
/** Patients can book from this long before a session, and change one until CHANGE_HOURS before. */
export const BOOKING_LEAD_HOURS = 3;
export const CHANGE_HOURS = 12;
export const BOOKING_HORIZON_DAYS = 45;

export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

export function buildSlots(opts: {
  from: Day; to: Day; rules: AvailabilityRule[]; daysOff: Day[]; busy: Busy[]; sessionMinutes: number; notBefore: Date;
}): Date[] {
  const busy = opts.busy.map((b) => [new Date(b.startsAt).getTime(), new Date(b.endsAt).getTime()] as const);
  const length = opts.sessionMinutes * 60_000;
  const out: Date[] = [];
  for (let day = opts.from; day <= opts.to; day = addDays(day, 1)) {
    if (opts.daysOff.includes(day)) continue;
    const rules = opts.rules.filter((r) => r.weekday === weekdayOf(day)).sort((a, b) => a.startMin - b.startMin);
    for (const rule of rules) {
      for (let m = rule.startMin; m + opts.sessionMinutes <= rule.endMin; m += opts.sessionMinutes + SESSION_GAP_MIN) {
        const at = instant(day, m);
        const start = at.getTime();
        if (start < opts.notBefore.getTime()) continue;
        if (busy.some(([s, e]) => overlaps(start, start + length, s, e))) continue;
        out.push(at);
      }
    }
  }
  return out;
}
