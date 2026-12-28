import { type Day, dayRange, weekdayOf } from './time.ts';

export type Frequency = 'once' | 'daily' | 'weekly';
export interface Schedule { frequency: Frequency; weekdays: number[]; startDay: Day; endDay: Day | null }

/**
 * Whether a task belongs on a day's list. A one-off task stays on the list from its
 * start day until it is done, then shows only on the day it was done.
 */
export function isDue(task: Schedule, day: Day, doneDays: readonly Day[] = []): boolean {
  if (day < task.startDay || (task.endDay && day > task.endDay)) return false;
  if (task.frequency === 'daily') return true;
  if (task.frequency === 'weekly') return task.weekdays.includes(weekdayOf(day));
  return doneDays.length === 0 || doneDays.includes(day);
}

/** How many times a task was expected and done between two days, both included. */
export function adherence(task: Schedule, doneDays: readonly Day[], from: Day, to: Day): { due: number; done: number } {
  const inRange = doneDays.filter((d) => d >= from && d <= to);
  if (task.frequency === 'once') {
    const due = (task.startDay >= from && task.startDay <= to) || inRange.length > 0 ? 1 : 0;
    return { due, done: Math.min(inRange.length, 1) };
  }
  const dueDays = dayRange(from, to).filter((d) => isDue(task, d));
  return { due: dueDays.length, done: dueDays.filter((d) => inRange.includes(d)).length };
}
