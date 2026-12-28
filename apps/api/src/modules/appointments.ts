import { addDays, type Appointment, BOOKING_HORIZON_DAYS, CHANGE_HOURS, dayOf, fmtTime, fmtWeekdayDate, today } from '@mindset/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db/index.ts';
import { seal } from '../lib/crypto.ts';
import { conflict, idParam, invalid, notFound, parse, text, zDay } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { getAppointments, openSlots, placeAppointment } from '../lib/store.ts';

export const slotRange = async (db: Db, therapistId: string) =>
  (await openSlots(db, therapistId, today(), addDays(today(), BOOKING_HORIZON_DAYS))).map((d) => d.toISOString());

const when = (at: Date | string) => `${fmtWeekdayDate(dayOf(at))}، ساعت ${fmtTime(at)}`;
const zStart = z.iso.datetime().transform((v) => new Date(v));
const zMode = z.enum(['online', 'in_person']);

async function find(db: Db, id: string, column: 'patient_id' | 'therapist_id', userId: string): Promise<Appointment> {
  const [a] = await getAppointments(db, `a.id = $1 and a.${column} = $2`, [id, userId]);
  if (!a) throw notFound('نوبت');
  return a;
}
function requireChangeable(a: Appointment) {
  if (a.status !== 'scheduled') throw conflict('این نوبت دیگر قابل تغییر نیست.');
  if (new Date(a.startsAt).getTime() - Date.now() < CHANGE_HOURS * 3_600_000) {
    throw conflict('کمتر از ۱۲ ساعت تا جلسه مانده است. برای تغییر، با درمانگر تماس بگیرید.');
  }
}

/** Mounted under /patient, which already requires the patient role. */
export async function patientAppointments(app: FastifyInstance) {
  const { db } = app;
  app.get('/appointments', async (req) => getAppointments(db, 'a.patient_id = $1 order by a.starts_at desc', [req.user.id]));

  app.post('/appointments', async (req) => {
    const body = parse(z.object({ therapistId: z.uuid(), startsAt: zStart, mode: zMode, topic: text(500, 0).default(''), grantAccess: z.boolean() }), req.body);
    const therapist = await db.one('select 1 from therapists t join users u on u.id = t.user_id where t.user_id = $1 and u.active and t.accepting', [body.therapistId]);
    if (!therapist) throw invalid('این درمانگر در حال حاضر نوبت نمی‌دهد.');
    if (dayOf(body.startsAt) > addDays(today(), BOOKING_HORIZON_DAYS)) throw invalid('این زمان خارج از بازه‌ی رزرو است.');
    const id = await db.tx(async (tx) => {
      const id = await placeAppointment(tx, { patientId: req.user.id, ...body, onlyOpenSlots: true, day: dayOf(body.startsAt) });
      if (body.grantAccess) await setAccess(tx, req.user.id, body.therapistId, true);
      return id;
    });
    await notify(db, { userId: body.therapistId, kind: 'appointment', title: 'نوبت تازه', body: `${req.user.name}، ${when(body.startsAt)}`, link: '/appointments' });
    return find(db, id, 'patient_id', req.user.id);
  });

  app.post('/appointments/:id/reschedule', async (req) => {
    const { startsAt } = parse(z.object({ startsAt: zStart }), req.body);
    const a = await db.tx(async (tx) => {
      const a = await find(tx, idParam(req), 'patient_id', req.user.id);
      requireChangeable(a);
      await placeAppointment(tx, { id: a.id, patientId: req.user.id, therapistId: a.therapistId, startsAt, onlyOpenSlots: true, day: dayOf(startsAt) });
      return a;
    });
    await notify(db, { userId: a.therapistId, kind: 'appointment', title: 'جابه‌جایی نوبت', body: `${req.user.name}، زمان تازه: ${when(startsAt)}`, link: '/appointments' });
    return find(db, a.id, 'patient_id', req.user.id);
  });

  app.post('/appointments/:id/cancel', async (req) => {
    const a = await find(db, idParam(req), 'patient_id', req.user.id);
    requireChangeable(a);
    await db.q(`update appointments set status = 'cancelled', cancelled_by = 'patient' where id = $1`, [a.id]);
    await notify(db, { userId: a.therapistId, kind: 'appointment', title: 'لغو نوبت', body: `${req.user.name}، ${when(a.startsAt)}`, link: '/appointments' });
    return { ok: true };
  });
}

export async function setAccess(db: Db, patientId: string, therapistId: string, granted: boolean) {
  await db.q(
    `insert into care_access (patient_id, therapist_id, revoked_at) values ($1, $2, case when $3 then null else now() end)
     on conflict (patient_id, therapist_id) do update set revoked_at = excluded.revoked_at,
       granted_at = case when $3 and care_access.revoked_at is not null then now() else care_access.granted_at end`,
    [patientId, therapistId, granted],
  );
}

/** Mounted under /therapist. A therapist sees their own calendar, with or without access to the file. */
export async function therapistAppointments(app: FastifyInstance) {
  const { db } = app;
  app.get('/appointments', async (req) => {
    const { from, to } = parse(z.object({ from: zDay, to: zDay }), req.query);
    return getAppointments(db, `a.therapist_id = $1 and (a.starts_at at time zone 'Asia/Tehran')::date between $2 and $3 order by a.starts_at`, [req.user.id, from, to]);
  });

  app.post('/appointments', async (req) => {
    const body = parse(z.object({ patientId: z.uuid(), startsAt: zStart, mode: zMode }), req.body);
    if (body.startsAt < new Date()) throw invalid('زمان جلسه باید در آینده باشد.');
    if (!(await db.one('select 1 from care_access where patient_id = $1 and therapist_id = $2 and revoked_at is null', [body.patientId, req.user.id]))) throw notFound('مراجع');
    const id = await db.tx((tx) => placeAppointment(tx, { ...body, therapistId: req.user.id, onlyOpenSlots: false, day: dayOf(body.startsAt) }));
    await notify(db, { userId: body.patientId, kind: 'appointment', title: 'نوبت تازه برای شما', body: when(body.startsAt), link: '/appointments' });
    return find(db, id, 'therapist_id', req.user.id);
  });

  app.post('/appointments/:id/reschedule', async (req) => {
    const { startsAt } = parse(z.object({ startsAt: zStart }), req.body);
    if (startsAt < new Date()) throw invalid('زمان جلسه باید در آینده باشد.');
    const a = await db.tx(async (tx) => {
      const a = await find(tx, idParam(req), 'therapist_id', req.user.id);
      if (a.status !== 'scheduled') throw conflict('این نوبت دیگر قابل تغییر نیست.');
      await placeAppointment(tx, { id: a.id, patientId: a.patientId, therapistId: req.user.id, startsAt, onlyOpenSlots: false, day: dayOf(startsAt) });
      return a;
    });
    await notify(db, { userId: a.patientId, kind: 'appointment', title: 'زمان جلسه‌ی شما تغییر کرد', body: `زمان تازه: ${when(startsAt)}`, link: '/appointments' });
    return find(db, a.id, 'therapist_id', req.user.id);
  });

  app.post('/appointments/:id/status', async (req) => {
    const body = parse(z.object({ status: z.enum(['completed', 'no_show', 'cancelled']), summary: text(4000, 0).optional() }), req.body);
    const a = await find(db, idParam(req), 'therapist_id', req.user.id);
    if (a.status === 'cancelled') throw conflict('این نوبت لغو شده است.');
    if (body.status === 'cancelled') {
      if (a.status !== 'scheduled') throw conflict('این نوبت دیگر قابل لغو نیست.');
      await db.q(`update appointments set status = 'cancelled', cancelled_by = 'therapist' where id = $1`, [a.id]);
      await notify(db, { userId: a.patientId, kind: 'appointment', title: 'جلسه‌ی شما لغو شد', body: when(a.startsAt), link: '/appointments' });
    } else {
      if (new Date(a.startsAt) > new Date()) throw conflict('این جلسه هنوز شروع نشده است.');
      await db.q('update appointments set status = $2, summary_enc = coalesce($3, summary_enc) where id = $1', [a.id, body.status, body.summary === undefined ? null : seal(body.summary)]);
    }
    return find(db, a.id, 'therapist_id', req.user.id);
  });

  app.get('/availability', async (req) => ({
    rules: (await db.q('select id, weekday, start_min, end_min from availability where therapist_id = $1 order by weekday, start_min', [req.user.id])).map((r) => ({ weekday: r.weekday, startMin: r.start_min, endMin: r.end_min })),
    daysOff: (await db.q('select day from days_off where therapist_id = $1 and day >= $2 order by day', [req.user.id, today()])).map((r) => r.day),
  }));
  app.put('/availability', async (req) => {
    const zRule = z.object({ weekday: z.number().int().min(0).max(6), startMin: z.number().int().min(0).max(1440), endMin: z.number().int().min(0).max(1440) })
      .refine((r) => r.endMin > r.startMin, 'ساعت پایان باید بعد از ساعت شروع باشد.');
    const body = parse(z.object({ rules: z.array(zRule).max(30), daysOff: z.array(zDay).max(120) }), req.body);
    const clash = body.rules.some((a, i) => body.rules.some((b, j) => i < j && a.weekday === b.weekday && a.startMin < b.endMin && b.startMin < a.endMin));
    if (clash) throw invalid('دو بازه در یک روز با هم تداخل دارند.');
    await db.tx(async (tx) => {
      await tx.q('delete from availability where therapist_id = $1', [req.user.id]);
      for (const r of body.rules) await tx.q('insert into availability (therapist_id, weekday, start_min, end_min) values ($1, $2, $3, $4)', [req.user.id, r.weekday, r.startMin, r.endMin]);
      await tx.q('delete from days_off where therapist_id = $1 and day >= $2', [req.user.id, today()]);
      for (const d of new Set(body.daysOff)) await tx.q('insert into days_off (therapist_id, day) values ($1, $2) on conflict do nothing', [req.user.id, d]);
    });
    return { ok: true };
  });
}
