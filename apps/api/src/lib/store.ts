import {
  addDays, adherence, type Appointment, type AssignedProgram, BOOKING_LEAD_HOURS, buildSlots, type Day, diffDays, fa, fmtDecimal, type Goal, isDue,
  type ItemKind, type Mood, overlaps, type ReportData, type Task, type TherapistCard, today,
} from '@mindset/shared';
import type { Db } from '../db/index.ts';
import { seal, unseal } from './crypto.ts';
import { conflict } from './http.ts';

/* Reads shared by the patient and therapist sides. Callers check access first. */

const toMood = (r: any): Mood => ({
  day: r.day, mood: r.mood, energy: r.energy, anxiety: r.anxiety, sleepHours: r.sleep_hours === null ? null : Number(r.sleep_hours),
  emotions: r.emotions, note: unseal(r.note_enc),
});
export const getMoods = async (db: Db, patientId: string, from: Day, to: Day): Promise<Mood[]> =>
  (await db.q('select * from moods where patient_id = $1 and day between $2 and $3 order by day', [patientId, from, to])).map(toMood);

export const toGoal = (r: any): Goal => ({
  id: r.id, title: r.title, detail: r.detail, target: r.target, unit: r.unit, progress: r.progress, dueDay: r.due_day, status: r.status,
  byTherapist: r.created_by !== r.patient_id,
});
export const getGoals = async (db: Db, patientId: string): Promise<Goal[]> =>
  (await db.q(`select * from goals where patient_id = $1 and status <> 'archived' order by status, created_at desc`, [patientId])).map(toGoal);

export async function getTasks(db: Db, patientId: string, from: Day, to: Day): Promise<Task[]> {
  const rows = await db.q(
    `select t.*, coalesce((select jsonb_agg(d.day::text order by d.day) from task_done d where d.task_id = t.id), '[]') as done_days
       from tasks t where t.patient_id = $1 and t.start_day <= $3 and (t.end_day is null or t.end_day >= $2)
      order by (t.created_by = t.patient_id), t.created_at`,
    [patientId, from, to],
  );
  return rows.map((r) => ({
    id: r.id, title: r.title, note: r.note, kind: r.kind, refId: r.ref_id, frequency: r.frequency, weekdays: r.weekdays, startDay: r.start_day,
    endDay: r.end_day, byTherapist: r.created_by !== r.patient_id, programId: r.assignment_id, doneDays: r.done_days,
  }));
}
export const tasksOn = async (db: Db, patientId: string, day: Day) =>
  (await getTasks(db, patientId, day, day)).filter((t) => isDue(t, day, t.doneDays)).map((t) => ({ ...t, done: t.doneDays.includes(day) }));

export interface NewTask { title: string; note: string; kind: ItemKind; refId: string | null; frequency: string; weekdays: number[]; startDay: Day; endDay: Day | null; assignmentId?: string }
export const addTask = (db: Db, patientId: string, by: string, t: NewTask) =>
  db.one<{ id: string }>(
    `insert into tasks (patient_id, created_by, assignment_id, title, note, kind, ref_id, frequency, weekdays, start_day, end_day)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11) returning id`,
    [patientId, by, t.assignmentId ?? null, t.title, t.note, t.kind, t.refId, t.frequency, JSON.stringify(t.weekdays), t.startDay, t.endDay],
  );
/** Ends a task without losing its history. One that never ran is removed. */
export async function endTask(db: Db, id: string): Promise<void> {
  const yesterday = addDays(today(), -1);
  await db.q('delete from tasks where id = $1 and start_day > $2 and not exists (select 1 from task_done where task_id = $1)', [id, yesterday]);
  await db.q('update tasks set end_day = $2 where id = $1 and (end_day is null or end_day > $2)', [id, yesterday]);
}

export async function getPrograms(db: Db, patientId: string): Promise<AssignedProgram[]> {
  const rows = await db.q('select * from program_assignments where patient_id = $1 order by created_at desc', [patientId]);
  if (!rows.length) return [];
  const tasks = await getTasks(db, patientId, '2000-01-01', '2999-12-31');
  return rows.map((r) => {
    const until = r.end_day < today() ? r.end_day : today();
    const counts = tasks.filter((t) => t.programId === r.id).map((t) => adherence(t, t.doneDays, r.start_day, until));
    return {
      id: r.id, title: r.title, summary: r.summary, startDay: r.start_day, endDay: r.end_day, status: r.status,
      due: counts.reduce((n, c) => n + c.due, 0), done: counts.reduce((n, c) => n + c.done, 0),
    };
  });
}

const APPOINTMENT_SQL = `select a.*, pu.name as patient_name, tu.name as therapist_name, t.room_url,
    exists (select 1 from care_access c where c.patient_id = a.patient_id and c.therapist_id = a.therapist_id and c.revoked_at is null) as has_access
  from appointments a join users pu on pu.id = a.patient_id join users tu on tu.id = a.therapist_id join therapists t on t.user_id = a.therapist_id`;
const toAppointment = (r: any): Appointment => ({
  id: r.id, startsAt: r.starts_at.toISOString(), endsAt: r.ends_at.toISOString(), mode: r.mode, status: r.status, topic: unseal(r.topic_enc), summary: unseal(r.summary_enc),
  therapistId: r.therapist_id, therapistName: r.therapist_name, patientId: r.patient_id, patientName: r.patient_name, cancelledBy: r.cancelled_by,
  roomUrl: r.status === 'scheduled' && r.mode === 'online' ? r.room_url : null, hasAccess: r.has_access,
});
export const getAppointments = async (db: Db, where: string, params: unknown[]): Promise<Appointment[]> =>
  (await db.q(`${APPOINTMENT_SQL} where ${where}`, params)).map(toAppointment);

export const listTherapists = async (db: Db): Promise<TherapistCard[]> =>
  (await db.q(`select u.id, u.name, t.* from therapists t join users u on u.id = t.user_id where u.active order by t.is_lead desc, u.created_at`)).map((r) => ({
    id: r.id, name: r.name, title: r.title, bio: r.bio, specialties: r.specialties, years: r.years, sessionMinutes: r.session_minutes, isLead: r.is_lead, accepting: r.accepting,
  }));

export async function openSlots(db: Db, therapistId: string, from: Day, to: Day, now = new Date()): Promise<Date[]> {
  const [therapist, rules, off, busy] = await Promise.all([
    db.one('select session_minutes from therapists where user_id = $1', [therapistId]),
    db.q('select weekday, start_min, end_min from availability where therapist_id = $1', [therapistId]),
    db.q<{ day: Day }>('select day from days_off where therapist_id = $1 and day between $2 and $3', [therapistId, from, to]),
    db.q(`select starts_at, ends_at from appointments where therapist_id = $1 and status = 'scheduled' and ends_at > now()`, [therapistId]),
  ]);
  if (!therapist) return [];
  return buildSlots({
    from, to, daysOff: off.map((d) => d.day), sessionMinutes: therapist.session_minutes,
    rules: rules.map((r) => ({ weekday: r.weekday, startMin: r.start_min, endMin: r.end_min })),
    busy: busy.map((b) => ({ startsAt: b.starts_at, endsAt: b.ends_at })), notBefore: new Date(now.getTime() + BOOKING_LEAD_HOURS * 3_600_000),
  });
}

/**
 * Creates or moves an appointment. Must run in a transaction: locking both people's rows
 * makes two simultaneous bookings queue up, so neither can overlap the other.
 */
export async function placeAppointment(db: Db, a: {
  id?: string; patientId: string; therapistId: string; startsAt: Date; mode?: string; topic?: string; onlyOpenSlots: boolean; day: Day;
}): Promise<string> {
  await db.q('select id from users where id in ($1, $2) order by id for update', [a.patientId, a.therapistId]);
  if (a.onlyOpenSlots) {
    const open = await openSlots(db, a.therapistId, a.day, a.day);
    if (!open.some((s) => s.getTime() === a.startsAt.getTime())) throw conflict('این زمان دیگر خالی نیست. لطفاً زمان دیگری انتخاب کنید.');
  }
  const minutes = (await db.one('select session_minutes from therapists where user_id = $1', [a.therapistId]))!.session_minutes;
  const end = new Date(a.startsAt.getTime() + minutes * 60_000);
  const others = await db.q(
    `select starts_at, ends_at, therapist_id = $1 as mine from appointments where status = 'scheduled' and (therapist_id = $1 or patient_id = $2) and id is distinct from $3::uuid`,
    [a.therapistId, a.patientId, a.id ?? null],
  );
  const clash = others.find((o) => overlaps(a.startsAt.getTime(), end.getTime(), o.starts_at.getTime(), o.ends_at.getTime()));
  if (clash) throw conflict(clash.mine ? 'این زمان دیگر خالی نیست. لطفاً زمان دیگری انتخاب کنید.' : 'در همین ساعت نوبت دیگری ثبت شده است.');
  if (a.id) {
    await db.q('update appointments set starts_at = $2, ends_at = $3 where id = $1', [a.id, a.startsAt, end]);
    return a.id;
  }
  const row = await db.one<{ id: string }>(
    `insert into appointments (patient_id, therapist_id, starts_at, ends_at, mode, topic_enc) values ($1, $2, $3, $4, $5, $6) returning id`,
    [a.patientId, a.therapistId, a.startsAt, end, a.mode, a.topic ? seal(a.topic) : null],
  );
  return row!.id;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const averages = (moods: Mood[]) => ({
  mood: mean(moods.map((m) => m.mood)), energy: mean(moods.map((m) => m.energy)), anxiety: mean(moods.map((m) => m.anxiety)),
  sleep: mean(moods.flatMap((m) => (m.sleepHours === null ? [] : [m.sleepHours]))),
});

export async function buildReport(db: Db, patientId: string, from: Day, to: Day): Promise<ReportData> {
  const totalDays = diffDays(to, from) + 1;
  const [moods, before, tasks, activity, sessions] = await Promise.all([
    getMoods(db, patientId, from, to),
    getMoods(db, patientId, addDays(from, -totalDays), addDays(from, -1)),
    getTasks(db, patientId, from, to),
    db.q(`select kind, count(*)::int as count, round(sum(seconds) / 60.0)::int as minutes from activities where patient_id = $1 and day between $2 and $3 group by kind order by count desc`, [patientId, from, to]),
    db.one(`select count(*)::int as n from appointments where patient_id = $1 and status = 'completed' and (starts_at at time zone 'Asia/Tehran')::date between $2 and $3`, [patientId, from, to]),
  ]);
  const counts = new Map<string, number>();
  for (const m of moods) for (const e of m.emotions) counts.set(e, (counts.get(e) ?? 0) + 1);
  const upTo = to < today() ? to : today();
  const items = tasks.map((t) => ({ title: t.title, ...adherence(t, t.doneDays, from, upTo) })).filter((t) => t.due > 0);
  const report: ReportData = {
    from, to, moods, avg: averages(moods), prev: averages(before), loggedDays: moods.length, totalDays,
    emotions: [...counts].map(([id, count]) => ({ id: id as any, count })).sort((a, b) => b.count - a.count).slice(0, 8),
    tasks: { due: items.reduce((n, t) => n + t.due, 0), done: items.reduce((n, t) => n + t.done, 0), items },
    activities: activity as ReportData['activities'], sessions: sessions!.n, insights: [],
  };
  report.insights = describe(report);
  return report;
}

/** Plain observations about the numbers. They describe self-reports and never name a condition. */
function describe(r: ReportData): string[] {
  const out: string[] = [];
  if (r.loggedDays < 3) return ['برای دیدن الگوها، دست‌کم سه روز ثبت حال لازم است.'];
  const change = (now: number | null, was: number | null) => (now === null || was === null ? 0 : now - was);
  const mood = change(r.avg.mood, r.prev.mood);
  if (Math.abs(mood) >= 0.3) out.push(`میانگین حال نسبت به دوره‌ی قبل ${fmtDecimal(Math.abs(mood))} واحد ${mood > 0 ? 'بالاتر' : 'پایین‌تر'} آمده است.`);
  else if (r.prev.mood !== null) out.push('میانگین حال نسبت به دوره‌ی قبل تقریباً ثابت مانده است.');
  const anxiety = change(r.avg.anxiety, r.prev.anxiety);
  if (Math.abs(anxiety) >= 0.3) out.push(`سطح اضطراب گزارش‌شده ${anxiety < 0 ? 'کاهش' : 'افزایش'} یافته است.`);

  const slept = r.moods.filter((m) => m.sleepHours !== null);
  const more = mean(slept.filter((m) => m.sleepHours! >= 7).map((m) => m.mood));
  const less = mean(slept.filter((m) => m.sleepHours! < 7).map((m) => m.mood));
  if (more !== null && less !== null && slept.length >= 6 && Math.abs(more - less) >= 0.4) {
    out.push(`در روزهایی با ۷ ساعت خواب یا بیشتر، حال ${more > less ? 'بهتر' : 'پایین‌تر'} ثبت شده است (${fmtDecimal(more)} در برابر ${fmtDecimal(less)}).`);
  }
  if (r.tasks.due) out.push(`${fa(r.tasks.done)} مورد از ${fa(r.tasks.due)} تمرین برنامه‌ریزی‌شده انجام شده است.`);
  return out;
}
