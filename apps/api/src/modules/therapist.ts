import {
  addDays, adherence, type AttentionReason, type ClinicalNote, dayRange, findItem, fmtDate, ITEM_KINDS, type PatientRow, type Program, type ProgramItem, today,
} from '@mindset/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db/index.ts';
import { audit, guard, requireAccess } from '../lib/auth.ts';
import { hashPassword, seal, temporaryPassword, unseal } from '../lib/crypto.ts';
import { ApiError, idParam, invalid, notFound, parse, text, zDay } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { addTask, buildReport, endTask, getAppointments, getGoals, getMoods, getPrograms, getTasks, toGoal } from '../lib/store.ts';
import { therapistAppointments } from './appointments.ts';
import { createPatient, zBirthYear, zFocus, zPhone } from './auth.ts';
import { getActivities, toEntry, toReport, zGoal, zSchedule, zTask } from './patient.ts';

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

async function patientRows(db: Db, therapistId: string): Promise<PatientRow[]> {
  const day = today();
  const rows = await db.q(
    `select u.id, u.name, u.phone, p.focus, (c.granted_at at time zone 'Asia/Tehran')::date as since,
        (select min(a.starts_at) from appointments a where a.patient_id = u.id and a.therapist_id = $1 and a.status = 'scheduled' and a.ends_at > now()) as next_at
       from care_access c join users u on u.id = c.patient_id join patients p on p.user_id = u.id
      where c.therapist_id = $1 and c.revoked_at is null and u.active order by u.name`,
    [therapistId],
  );
  return Promise.all(rows.map(async (r): Promise<PatientRow> => {
    const [moods, last, tasks] = await Promise.all([
      getMoods(db, r.id, addDays(day, -13), day),
      db.one('select day, mood from moods where patient_id = $1 order by day desc limit 1', [r.id]),
      getTasks(db, r.id, addDays(day, -13), day),
    ]);
    const counts = tasks.map((t) => adherence(t, t.doneDays, addDays(day, -13), addDays(day, -1)));
    const due = counts.reduce((n, c) => n + c.due, 0);
    const done = counts.reduce((n, c) => n + c.done, 0);
    const recent = moods.slice(-3);
    const attention: AttentionReason[] = [];
    if (recent.length === 3 && avg(recent.map((m) => m.mood)) <= 2) attention.push('low_mood');
    if (recent.length === 3 && avg(recent.map((m) => m.anxiety)) >= 4) attention.push('high_anxiety');
    if (r.since < addDays(day, -5) && (!last || last.day < addDays(day, -4))) attention.push('silent');
    if (due >= 5 && done / due < 0.35) attention.push('low_adherence');
    return {
      id: r.id, name: r.name, phone: r.phone, focus: r.focus, since: r.since, lastMood: last ? { day: last.day, mood: last.mood } : null,
      moodTrend: dayRange(addDays(day, -13), day).map((d) => moods.find((m) => m.day === d)?.mood ?? null), adherence: due ? done / due : null, nextAppointment: r.next_at?.toISOString() ?? null, attention,
    };
  }));
}

const zItem = z.object({ kind: z.enum(ITEM_KINDS as [ProgramItem['kind'], ...ProgramItem['kind'][]]), refId: z.string().max(60).nullable(), title: text(120), note: text(500, 0).default(''), ...zSchedule, fromWeek: z.number().int().min(1), toWeek: z.number().int().min(1) })
  .refine((i) => i.toWeek >= i.fromWeek, 'هفته‌ی پایان باید بعد از هفته‌ی شروع باشد.')
  .refine((i) => i.frequency !== 'weekly' || i.weekdays.length > 0, 'برای کارهای هفتگی دست‌کم یک روز انتخاب کنید.')
  .refine((i) => !['exercise', 'game', 'audio'].includes(i.kind) || findItem(i.kind, i.refId), 'این مورد در کتابخانه نیست.');
const zProgram = z.object({ title: text(120), summary: text(500, 0).default(''), weeks: z.number().int().min(1).max(26), items: z.array(zItem).min(1, 'دست‌کم یک تمرین اضافه کنید.').max(40) })
  .refine((p) => p.items.every((i) => i.toWeek <= p.weeks), 'هفته‌ی پایان تمرین‌ها از طول برنامه بیشتر است.');

export async function assignProgram(db: Db, therapistId: string, patientId: string, programId: string, startDay: string): Promise<void> {
  const p = await db.one('select * from programs where id = $1 and therapist_id = $2 and not archived', [programId, therapistId]);
  if (!p) throw notFound('برنامه');
  await db.tx(async (tx) => {
    const a = (await tx.one<{ id: string }>(
      'insert into program_assignments (program_id, patient_id, therapist_id, title, summary, start_day, end_day) values ($1, $2, $3, $4, $5, $6, $7) returning id',
      [p.id, patientId, therapistId, p.title, p.summary, startDay, addDays(startDay, p.weeks * 7 - 1)],
    ))!;
    for (const i of p.items as ProgramItem[]) {
      await addTask(tx, patientId, therapistId, { ...i, assignmentId: a.id, startDay: addDays(startDay, (i.fromWeek - 1) * 7), endDay: addDays(startDay, i.toWeek * 7 - 1) });
    }
  });
}

export async function therapistRoutes(app: FastifyInstance) {
  const { db } = app;
  guard(app, { role: 'therapist' });
  await app.register(therapistAppointments);

  app.get('/overview', async (req) => {
    const id = req.user.id;
    const day = today();
    const [patients, appointments, feed] = await Promise.all([
      patientRows(db, id),
      getAppointments(db, `a.therapist_id = $1 and a.status <> 'cancelled' and (a.starts_at at time zone 'Asia/Tehran')::date between $2 and $3 order by a.starts_at`, [id, day, addDays(day, 6)]),
      db.q(
        `select f.*, u.name from (
           select patient_id, 'mood' as kind, null as ref_id, mood as value, updated_at as at from moods where day >= $2
           union all select patient_id, kind, ref_id, score, at from activities where day >= $2
           union all select patient_id, 'journal', null, null, created_at from journal where shared and created_at > now() - interval '7 days'
         ) f join care_access c on c.patient_id = f.patient_id and c.therapist_id = $1 and c.revoked_at is null join users u on u.id = f.patient_id
         order by f.at desc limit 12`, [id, addDays(day, -6)],
      ),
    ]);
    return {
      patients, appointments,
      feed: feed.map((f) => ({ patientId: f.patient_id, name: f.name, kind: f.kind, title: f.ref_id ? findItem(f.kind, f.ref_id)?.title : null, value: f.value, at: f.at })),
    };
  });

  app.get('/patients', async (req) => patientRows(db, req.user.id));
  app.post('/patients', async (req) => {
    const b = parse(z.object({ name: text(80, 2), phone: zPhone, birthYear: zBirthYear, focus: zFocus }), req.body);
    const password = temporaryPassword();
    const id = await createPatient(db, { ...b, password, therapistId: req.user.id, temporary: true });
    await audit(db, req.user.id, id, 'create_patient');
    return { id, password };
  });

  app.register(async (scope) => {
    const pid = (req: any) => idParam(req, 'pid');
    /** Every route below reads one patient's file, so the check sits on the scope, not in each handler. */
    scope.addHook('preHandler', async (req) => {
      await requireAccess(db, req.user, pid(req), `${req.method.toLowerCase()} ${req.routeOptions.url?.split(':pid')[1] || '/'}`);
    });

    scope.get('/', async (req) => {
      const id = pid(req);
      const [row, extra, goals, tasks, programs, appointments] = await Promise.all([
        patientRows(db, req.user.id).then((rows) => rows.find((r) => r.id === id)),
        db.one('select p.birth_year from patients p where user_id = $1', [id]),
        getGoals(db, id), getTasks(db, id, addDays(today(), -28), addDays(today(), 60)), getPrograms(db, id),
        getAppointments(db, 'a.patient_id = $1 and a.therapist_id = $2 order by a.starts_at desc', [id, req.user.id]),
      ]);
      if (!row) throw notFound('مراجع');
      return { ...row, birthYear: extra!.birth_year, goals, tasks, programs, appointments };
    });
    scope.get('/moods', async (req) => {
      const { from, to } = parse(z.object({ from: zDay, to: zDay }), req.query);
      return getMoods(db, pid(req), from, to);
    });
    scope.get('/activities', async (req) => getActivities(db, pid(req)));
    scope.get('/journal', async (req) => (await db.q('select * from journal where patient_id = $1 and shared order by created_at desc', [pid(req)])).map(toEntry));

    scope.post('/tasks', async (req) => {
      const task = parse(zTask, req.body);
      const out = await addTask(db, pid(req), req.user.id, task);
      await notify(db, { userId: pid(req), kind: 'task', title: 'تمرین تازه', body: task.title, link: '/tasks' });
      return out;
    });
    scope.delete('/tasks/:id', async (req) => {
      const id = idParam(req);
      if (!(await db.one('select 1 from tasks where id = $1 and patient_id = $2 and created_by <> patient_id', [id, pid(req)]))) throw notFound('تمرین');
      await endTask(db, id);
      return { ok: true };
    });
    scope.post('/goals', async (req) => {
      const g = parse(zGoal, req.body);
      const row = await db.one('insert into goals (patient_id, created_by, title, detail, target, unit, due_day) values ($1, $2, $3, $4, $5, $6, $7) returning *', [pid(req), req.user.id, g.title, g.detail, g.target, g.unit, g.dueDay]);
      await notify(db, { userId: pid(req), kind: 'task', title: 'هدف تازه', body: g.title, link: '/tasks' });
      return toGoal(row);
    });
    scope.post('/programs', async (req) => {
      const b = parse(z.object({ programId: z.uuid(), startDay: zDay }), req.body);
      if (b.startDay < today()) throw invalid('تاریخ شروع نمی‌تواند در گذشته باشد.');
      await assignProgram(db, req.user.id, pid(req), b.programId, b.startDay);
      await notify(db, { userId: pid(req), kind: 'task', title: 'برنامه‌ی تازه‌ی شما آماده است', link: '/tasks' });
      return { ok: true };
    });
    scope.post('/programs/:id/stop', async (req) => {
      const row = await db.one(`update program_assignments set status = 'stopped' where id = $1 and patient_id = $2 and therapist_id = $3 returning id`, [idParam(req), pid(req), req.user.id]);
      if (!row) throw notFound('برنامه');
      for (const t of await db.q<{ id: string }>('select id from tasks where assignment_id = $1', [row.id])) await endTask(db, t.id);
      return { ok: true };
    });

    const toNote = (r: any): ClinicalNote => ({ id: r.id, kind: r.kind, body: unseal(r.body_enc), createdAt: r.created_at, updatedAt: r.updated_at });
    const zNote = z.object({ kind: z.enum(['session', 'observation', 'plan']), body: text(20_000) });
    scope.get('/notes', async (req) => (await db.q('select * from clinical_notes where patient_id = $1 and therapist_id = $2 order by created_at desc', [pid(req), req.user.id])).map(toNote));
    scope.post('/notes', async (req) => {
      const n = parse(zNote, req.body);
      return toNote(await db.one('insert into clinical_notes (patient_id, therapist_id, kind, body_enc) values ($1, $2, $3, $4) returning *', [pid(req), req.user.id, n.kind, seal(n.body)]));
    });
    scope.put('/notes/:id', async (req) => {
      const n = parse(zNote, req.body);
      const row = await db.one('update clinical_notes set kind = $4, body_enc = $5, updated_at = now() where id = $1 and patient_id = $2 and therapist_id = $3 returning *', [idParam(req), pid(req), req.user.id, n.kind, seal(n.body)]);
      if (!row) throw notFound('یادداشت');
      return toNote(row);
    });
    scope.delete('/notes/:id', async (req) => {
      await db.q('delete from clinical_notes where id = $1 and patient_id = $2 and therapist_id = $3', [idParam(req), pid(req), req.user.id]);
      return { ok: true };
    });

    const zRange = z.object({ from: zDay, to: zDay }).refine((r) => r.from <= r.to && r.to <= addDays(r.from, 366), 'بازه‌ی گزارش درست نیست.');
    const REPORT = 'select r.*, u.name as therapist_name from reports r join users u on u.id = r.therapist_id where r.patient_id = $1 and r.therapist_id = $2';
    scope.get('/report-preview', async (req) => {
      const r = parse(zRange, req.query);
      return buildReport(db, pid(req), r.from, r.to);
    });
    scope.get('/reports', async (req) => (await db.q(`${REPORT} order by r.created_at desc`, [pid(req), req.user.id])).map(toReport));
    scope.post('/reports', async (req) => {
      const range = parse(zRange, req.body);
      const b = parse(z.object({ comment: text(5000, 0), shared: z.boolean() }), req.body);
      const data = await buildReport(db, pid(req), range.from, range.to);
      const row = (await db.one<{ id: string }>('insert into reports (patient_id, therapist_id, from_day, to_day, data_enc, comment_enc, shared) values ($1, $2, $3, $4, $5, $6, $7) returning id', [pid(req), req.user.id, range.from, range.to, seal(JSON.stringify(data)), seal(b.comment), b.shared]))!;
      if (b.shared) await notify(db, { userId: pid(req), kind: 'report', title: 'گزارش تازه از درمانگر', body: `${fmtDate(range.from)} تا ${fmtDate(range.to)}`, link: '/progress' });
      return toReport(await db.one(`${REPORT} and r.id = $3`, [pid(req), req.user.id, row.id]));
    });

    scope.post('/reset-password', async (req) => {
      const password = temporaryPassword();
      await resetPassword(db, pid(req), password);
      await notify(db, { userId: pid(req), kind: 'account', title: 'رمز شما بازنشانی شد', body: 'درمانگر برای شما رمز موقت ساخت. اگر این درخواست از شما نبوده، موضوع را پیگیری کنید.' });
      return { password };
    });
  }, { prefix: '/patients/:pid' });

  /* Program templates */
  const toProgram = (r: any): Program => ({ id: r.id, title: r.title, summary: r.summary, weeks: r.weeks, items: r.items, activeCount: r.active_count ?? 0 });
  app.get('/programs', async (req) =>
    (await db.q(`select p.*, (select count(*)::int from program_assignments a where a.program_id = p.id and a.status = 'active' and a.end_day >= $2) as active_count
       from programs p where therapist_id = $1 and not archived order by created_at`, [req.user.id, today()])).map(toProgram));
  app.post('/programs', async (req) => {
    const p = parse(zProgram, req.body);
    return toProgram(await db.one('insert into programs (therapist_id, title, summary, weeks, items) values ($1, $2, $3, $4, $5::jsonb) returning *', [req.user.id, p.title, p.summary, p.weeks, JSON.stringify(p.items)]));
  });
  app.put('/programs/:id', async (req) => {
    const p = parse(zProgram, req.body);
    const row = await db.one('update programs set title = $3, summary = $4, weeks = $5, items = $6::jsonb where id = $1 and therapist_id = $2 returning *', [idParam(req), req.user.id, p.title, p.summary, p.weeks, JSON.stringify(p.items)]);
    if (!row) throw notFound('برنامه');
    return toProgram(row);
  });
  app.delete('/programs/:id', async (req) => {
    await db.q('update programs set archived = true where id = $1 and therapist_id = $2', [idParam(req), req.user.id]);
    return { ok: true };
  });

  app.get('/reports', async (req) =>
    (await db.q(
      `select r.*, tu.name as therapist_name, pu.name as patient_name from reports r join users tu on tu.id = r.therapist_id join users pu on pu.id = r.patient_id
         join care_access c on c.patient_id = r.patient_id and c.therapist_id = r.therapist_id and c.revoked_at is null
        where r.therapist_id = $1 order by r.created_at desc limit 100`, [req.user.id],
    )).map((r) => ({ id: r.id, patientId: r.patient_id, patientName: r.patient_name, from: r.from_day, to: r.to_day, shared: r.shared, createdAt: r.created_at })));

  app.patch('/profile', async (req) => {
    const b = parse(z.object({
      title: text(80, 0), bio: text(1000, 0), specialties: z.array(text(40)).max(10), years: z.number().int().min(0).max(70), sessionMinutes: z.number().int().min(20).max(120), accepting: z.boolean(),
      roomUrl: z.url({ protocol: /^https$/, error: 'نشانی اتاق آنلاین باید با https شروع شود.' }).max(300).nullable(),
    }), req.body);
    await db.q('update therapists set title = $2, bio = $3, specialties = $4::jsonb, years = $5, session_minutes = $6, accepting = $7, room_url = $8 where user_id = $1',
      [req.user.id, b.title, b.bio, JSON.stringify(b.specialties), b.years, b.sessionMinutes, b.accepting, b.roomUrl]);
    return { ok: true };
  });

  /* Team: only the lead therapist authorises colleagues. This gives no access to their patients. */
  app.register(async (scope) => {
    scope.addHook('preHandler', async (req) => {
      if (!req.user.isLead) throw new ApiError(403, 'forbidden', 'این بخش فقط برای درمانگر ارشد است.');
    });
    scope.get('/', async () =>
      db.q(`select u.id, u.name, u.phone, u.active, t.title, t.is_lead as "isLead", (select count(*)::int from care_access c where c.therapist_id = u.id and c.revoked_at is null) as patients
              from therapists t join users u on u.id = t.user_id order by t.is_lead desc, u.created_at`));
    scope.post('/', async (req) => {
      const b = parse(z.object({ name: text(80, 2), phone: zPhone, title: text(80, 0) }), req.body);
      const password = temporaryPassword();
      const hash = await hashPassword(password);
      await db.tx(async (tx) => {
        const u = await tx.one<{ id: string }>(`insert into users (role, phone, name, password_hash, must_change_password) values ('therapist', $1, $2, $3, true) on conflict (phone) do nothing returning id`, [b.phone, b.name, hash]);
        if (!u) throw new ApiError(409, 'conflict', 'ساخت حساب با این شماره ممکن نیست.');
        await tx.q('insert into therapists (user_id, title, accepting) values ($1, $2, false)', [u.id, b.title]);
      });
      return { password };
    });
    scope.patch('/:id', async (req) => {
      const { active } = parse(z.object({ active: z.boolean() }), req.body);
      const id = idParam(req);
      if (id === req.user.id) throw invalid('نمی‌توانید حساب خودتان را غیرفعال کنید.');
      const row = await db.one(`update users set active = $2 where id = $1 and role = 'therapist' returning id`, [id, active]);
      if (!row) throw notFound('درمانگر');
      if (!active) await db.q('delete from sessions where user_id = $1', [id]);
      return { ok: true };
    });
    scope.post('/:id/reset-password', async (req) => {
      const id = idParam(req);
      if (!(await db.one(`select 1 from therapists where user_id = $1 and not is_lead`, [id]))) throw notFound('درمانگر');
      const password = temporaryPassword();
      await resetPassword(db, id, password);
      return { password };
    });
  }, { prefix: '/team' });
}

async function resetPassword(db: Db, userId: string, password: string) {
  await db.q('update users set password_hash = $2, must_change_password = true, failed_logins = 0, locked_until = null where id = $1', [userId, await hashPassword(password)]);
  await db.q('delete from sessions where user_id = $1', [userId]);
}
