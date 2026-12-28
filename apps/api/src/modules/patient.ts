import {
  addDays, type Activity, diffDays, EMOTION_IDS, endOfMonth, findItem, type Goal, isDue, ITEM_KINDS, type JournalEntry, recommend, startOfMonth, startOfWeek,
  type SavedReport, today, type TodayView,
} from '@mindset/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db/index.ts';
import { guard } from '../lib/auth.ts';
import { seal, unseal } from '../lib/crypto.ts';
import { idParam, invalid, notFound, parse, text, zDay, zLevel, zMinute } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { addTask, buildReport, endTask, getAppointments, getGoals, getMoods, getPrograms, getTasks, tasksOn, toGoal } from '../lib/store.ts';
import { patientAppointments, setAccess } from './appointments.ts';
import { zBirthYear, zFocus } from './auth.ts';

export const zGoal = z.object({ title: text(120), detail: text(500, 0).default(''), target: z.number().int().min(1).max(1000), unit: text(20, 0).default(''), dueDay: zDay.nullable().default(null) });
export const zSchedule = {
  frequency: z.enum(['once', 'daily', 'weekly']), weekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
};
export const zTask = z.object({ title: text(120), note: text(500, 0).default(''), kind: z.enum(ITEM_KINDS as [string, ...string[]]), refId: z.string().max(60).nullable().default(null), ...zSchedule, startDay: zDay, endDay: zDay.nullable().default(null) })
  .refine((t) => t.frequency !== 'weekly' || t.weekdays.length > 0, 'دست‌کم یک روز هفته را انتخاب کنید.')
  .refine((t) => !t.endDay || t.endDay >= t.startDay, 'تاریخ پایان باید بعد از شروع باشد.')
  .refine((t) => !['exercise', 'game', 'audio'].includes(t.kind) || findItem(t.kind as any, t.refId), 'این مورد در کتابخانه نیست.')
  .transform((t) => ({ ...t, kind: t.kind as Activity['kind'] }));

export const toEntry = (r: any): JournalEntry => ({ id: r.id, title: unseal(r.title_enc), body: unseal(r.body_enc), mood: r.mood, shared: r.shared, createdAt: r.created_at, updatedAt: r.updated_at });
export const toReport = (r: any): SavedReport => ({
  id: r.id, from: r.from_day, to: r.to_day, comment: unseal(r.comment_enc), shared: r.shared, therapistName: r.therapist_name, createdAt: r.created_at, data: JSON.parse(unseal(r.data_enc)),
});
export const getActivities = async (db: Db, patientId: string, limit = 100): Promise<Activity[]> =>
  (await db.q('select * from activities where patient_id = $1 order by at desc limit $2', [patientId, limit])).map((r) => ({
    id: r.id, kind: r.kind, refId: r.ref_id, title: findItem(r.kind, r.ref_id)?.title ?? r.ref_id, seconds: r.seconds, score: r.score, at: r.at,
  }));

/** Consecutive days with a check-in, ending today or yesterday. */
async function streak(db: Db, patientId: string): Promise<number> {
  const days = (await db.q<{ day: string }>('select day from moods where patient_id = $1 order by day desc limit 400', [patientId])).map((r) => r.day);
  if (!days.length || diffDays(today(), days[0]!) > 1) return 0;
  let n = 1;
  while (n < days.length && diffDays(days[n - 1]!, days[n]!) === 1) n++;
  return n;
}

/** Marks today's matching tasks done when the patient completes the thing they point at. */
async function completeMatching(db: Db, patientId: string, kind: string, refId: string | null) {
  for (const t of await tasksOn(db, patientId, today())) {
    if (!t.done && t.kind === kind && (refId === null || t.refId === refId)) await db.q('insert into task_done (task_id, day) values ($1, $2) on conflict do nothing', [t.id, today()]);
  }
}

export async function patientRoutes(app: FastifyInstance) {
  const { db } = app;
  guard(app, { role: 'patient' });
  await app.register(patientAppointments);

  app.get('/today', async (req): Promise<TodayView> => {
    const id = req.user.id;
    const day = today();
    const [week, tasks, goals, next, days, done] = await Promise.all([
      getMoods(db, id, addDays(day, -6), day), tasksOn(db, id, day), getGoals(db, id),
      getAppointments(db, `a.patient_id = $1 and a.status = 'scheduled' and a.ends_at > now() order by a.starts_at limit 1`, [id]),
      streak(db, id), db.q<{ ref_id: string }>('select distinct ref_id from activities where patient_id = $1 and day = $2', [id, day]),
    ]);
    const mood = week.find((m) => m.day === day) ?? null;
    const latest = mood ?? week.at(-1) ?? null;
    return {
      mood, week, streak: days, tasks, goals: goals.filter((g) => g.status === 'active'), nextAppointment: next[0] ?? null,
      recommendations: recommend(latest, [...done.map((d) => d.ref_id), ...tasks.flatMap((t) => (t.refId ? [t.refId] : []))]),
    };
  });

  app.get('/moods', async (req) => {
    const { from, to } = parse(z.object({ from: zDay, to: zDay }), req.query);
    return getMoods(db, req.user.id, from, to);
  });
  app.put('/moods/today', async (req) => {
    const b = parse(z.object({ mood: zLevel, energy: zLevel, anxiety: zLevel, sleepHours: z.number().min(0).max(24).nullable(), emotions: z.array(z.enum(EMOTION_IDS)).max(16), note: text(2000, 0) }), req.body);
    const id = req.user.id;
    await db.q(
      `insert into moods (patient_id, day, mood, energy, anxiety, sleep_hours, emotions, note_enc) values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
       on conflict (patient_id, day) do update set mood = $3, energy = $4, anxiety = $5, sleep_hours = $6, emotions = $7::jsonb, note_enc = $8, updated_at = now()`,
      [id, today(), b.mood, b.energy, b.anxiety, b.sleepHours, JSON.stringify(b.emotions), b.note ? seal(b.note) : null],
    );
    await completeMatching(db, id, 'mood', null);
    const recent = (await getMoods(db, id, addDays(today(), -4), today())).slice(-3);
    if (recent.length === 3 && recent.every((m) => m.mood <= 2)) {
      for (const t of await db.q<{ therapist_id: string }>('select therapist_id from care_access where patient_id = $1 and revoked_at is null', [id])) {
        await notify(db, { userId: t.therapist_id, kind: 'attention', title: 'نیاز به توجه', body: `پرونده‌ی ${req.user.name} را ببینید.`, link: `/patients/${id}`, dedupeKey: `low:${t.therapist_id}:${id}:${startOfWeek(today())}` });
      }
    }
    return { ok: true };
  });

  app.get('/goals', async (req) => getGoals(db, req.user.id));
  app.post('/goals', async (req) => {
    const g = parse(zGoal, req.body);
    return toGoal(await db.one('insert into goals (patient_id, created_by, title, detail, target, unit, due_day) values ($1, $1, $2, $3, $4, $5, $6) returning *', [req.user.id, g.title, g.detail, g.target, g.unit, g.dueDay]));
  });
  app.patch('/goals/:id', async (req): Promise<Goal> => {
    const b = parse(z.object({ progress: z.number().int().min(0).max(1000).optional(), archived: z.literal(true).optional() }), req.body);
    const row = await db.one(
      `update goals set progress = least(coalesce($3, progress), target),
         status = case when $4 then 'archived' when coalesce($3, progress) >= target then 'done' else 'active' end
       where id = $1 and patient_id = $2 returning *`,
      [idParam(req), req.user.id, b.progress ?? null, b.archived ?? false],
    );
    if (!row) throw notFound('هدف');
    return toGoal(row);
  });

  app.get('/tasks', async (req) => {
    const { from, to } = parse(z.object({ from: zDay, to: zDay }), req.query);
    return getTasks(db, req.user.id, from, to);
  });
  app.post('/tasks', async (req) => addTask(db, req.user.id, req.user.id, parse(zTask, req.body)));
  app.delete('/tasks/:id', async (req) => {
    const id = idParam(req);
    if (!(await db.one('select 1 from tasks where id = $1 and patient_id = $2 and created_by = $2', [id, req.user.id]))) throw notFound('کار');
    await endTask(db, id);
    return { ok: true };
  });
  app.put('/tasks/:id/done', async (req) => {
    const { day, done } = parse(z.object({ day: zDay, done: z.boolean() }), req.body);
    const id = idParam(req);
    if (day > today() || diffDays(today(), day) > 7) throw invalid('فقط روزهای هفته‌ی گذشته را می‌توانید تغییر دهید.');
    const task = (await getTasks(db, req.user.id, day, day)).find((t) => t.id === id);
    if (!task) throw notFound('کار');
    if (done && !isDue(task, day, task.doneDays)) throw invalid('این کار برای این روز نیست.');
    if (done) await db.q('insert into task_done (task_id, day) values ($1, $2) on conflict do nothing', [id, day]);
    else await db.q('delete from task_done where task_id = $1 and day = $2', [id, day]);
    return { ok: true };
  });
  app.get('/programs', async (req) => getPrograms(db, req.user.id));

  app.get('/activities', async (req) => getActivities(db, req.user.id));
  app.get('/bests', async (req) => db.q('select ref_id as "refId", max(score)::int as best, count(*)::int as plays from activities where patient_id = $1 and kind = \'game\' group by ref_id', [req.user.id]));
  app.post('/activities', async (req) => {
    const b = parse(z.object({ kind: z.enum(['exercise', 'game', 'audio']), refId: z.string().max(60), seconds: z.number().int().min(0).max(14_400), score: z.number().int().min(0).max(100).nullable().default(null) }), req.body);
    if (!findItem(b.kind, b.refId)) throw invalid('این مورد در کتابخانه نیست.');
    await db.q('insert into activities (patient_id, kind, ref_id, seconds, score, day) values ($1, $2, $3, $4, $5, $6)', [req.user.id, b.kind, b.refId, b.seconds, b.score, today()]);
    await completeMatching(db, req.user.id, b.kind, b.refId);
    return { ok: true };
  });

  const zEntry = z.object({ title: text(160, 0), body: text(20_000), mood: zLevel.nullable().default(null), shared: z.boolean().default(false) });
  const announceShare = async (user: { id: string; name: string }) => {
    for (const t of await db.q<{ therapist_id: string }>('select therapist_id from care_access where patient_id = $1 and revoked_at is null', [user.id])) {
      await notify(db, { userId: t.therapist_id, kind: 'journal', title: 'یادداشت هم‌رسانی‌شده', body: `${user.name} نوشته‌ای را با شما در میان گذاشت.`, link: `/patients/${user.id}?tab=journal` });
    }
  };
  app.get('/journal', async (req) => (await db.q('select * from journal where patient_id = $1 order by created_at desc', [req.user.id])).map(toEntry));
  app.post('/journal', async (req) => {
    const b = parse(zEntry, req.body);
    const row = await db.one('insert into journal (patient_id, title_enc, body_enc, mood, shared) values ($1, $2, $3, $4, $5) returning *', [req.user.id, seal(b.title), seal(b.body), b.mood, b.shared]);
    await completeMatching(db, req.user.id, 'journal', null);
    if (b.shared) await announceShare(req.user);
    return toEntry(row);
  });
  app.put('/journal/:id', async (req) => {
    const b = parse(zEntry, req.body);
    const before = await db.one('select shared from journal where id = $1 and patient_id = $2', [idParam(req), req.user.id]);
    if (!before) throw notFound('نوشته');
    const row = await db.one('update journal set title_enc = $3, body_enc = $4, mood = $5, shared = $6, updated_at = now() where id = $1 and patient_id = $2 returning *', [idParam(req), req.user.id, seal(b.title), seal(b.body), b.mood, b.shared]);
    if (b.shared && !before.shared) await announceShare(req.user);
    return toEntry(row);
  });
  app.delete('/journal/:id', async (req) => {
    await db.q('delete from journal where id = $1 and patient_id = $2', [idParam(req), req.user.id]);
    return { ok: true };
  });

  app.get('/report', async (req) => {
    const { period, offset } = parse(z.object({ period: z.enum(['week', 'month']), offset: z.coerce.number().int().min(0).max(60).default(0) }), req.query);
    let from = period === 'week' ? addDays(startOfWeek(today()), -7 * offset) : startOfMonth(today());
    if (period === 'month') for (let i = 0; i < offset; i++) from = startOfMonth(addDays(from, -1));
    return buildReport(db, req.user.id, from, period === 'week' ? addDays(from, 6) : endOfMonth(from));
  });
  app.get('/reports', async (req) =>
    (await db.q('select r.*, u.name as therapist_name from reports r join users u on u.id = r.therapist_id where r.patient_id = $1 and r.shared order by r.created_at desc', [req.user.id])).map(toReport));

  app.get('/access', async (req) =>
    db.q(`select t.user_id as "therapistId", u.name, t.title, coalesce(c.revoked_at is null and c.patient_id is not null, false) as granted,
            (select max(at) from audit_log l where l.patient_id = $1 and l.actor_id = t.user_id) as "lastSeen"
          from therapists t join users u on u.id = t.user_id left join care_access c on c.therapist_id = t.user_id and c.patient_id = $1
         where u.active order by t.is_lead desc, u.created_at`, [req.user.id]));
  app.put('/access/:id', async (req) => {
    const { granted } = parse(z.object({ granted: z.boolean() }), req.body);
    const id = idParam(req);
    if (!(await db.one('select 1 from therapists where user_id = $1', [id]))) throw notFound('درمانگر');
    await setAccess(db, req.user.id, id, granted);
    return { ok: true };
  });

  app.patch('/prefs', async (req) => {
    const b = parse(z.object({ birthYear: zBirthYear, focus: zFocus, moodReminder: z.boolean(), moodReminderMin: zMinute, taskReminder: z.boolean(), taskReminderMin: zMinute, appointmentReminder: z.boolean() }), req.body);
    await db.q(
      `update patients set birth_year = $2, focus = $3::jsonb, mood_reminder = $4, mood_reminder_min = $5, task_reminder = $6, task_reminder_min = $7, appointment_reminder = $8 where user_id = $1`,
      [req.user.id, b.birthYear, JSON.stringify(b.focus), b.moodReminder, b.moodReminderMin, b.taskReminder, b.taskReminderMin, b.appointmentReminder],
    );
    return { ok: true };
  });
}
