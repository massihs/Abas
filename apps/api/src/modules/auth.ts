import { FOCUS_AREAS, type Me, normalizePhone } from '@mindset/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config } from '../config.ts';
import type { Db } from '../db/index.ts';
import { DEMO_ACCOUNTS } from '../db/demo-accounts.ts';
import { clearSessionCookie, guard, startSession } from '../lib/auth.ts';
import { hashPassword, verifyPassword } from '../lib/crypto.ts';
import { ApiError, invalid, parse, text } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { listTherapists } from '../lib/store.ts';
import { slotRange } from './appointments.ts';

export const zPhone = z.string().transform((v, ctx) => {
  const phone = normalizePhone(v);
  if (!phone) ctx.addIssue({ code: 'custom', message: 'شماره‌ی موبایل درست نیست.' });
  return phone ?? '';
});
export const zPassword = z.string().min(8, 'رمز باید دست‌کم ۸ نویسه باشد.').max(200);
export const zBirthYear = z.number().int().min(1300).max(1400).nullable();
export const zFocus = z.array(z.enum(FOCUS_AREAS)).max(5);
const zClient = z.enum(['web', 'mobile']).default('web');

const MAX_FAILURES = 6;

async function loadMe(db: Db, id: string): Promise<Me> {
  const u = (await db.one(
    `select u.*, (select count(*)::int from notifications n where n.user_id = u.id and n.read_at is null) as unread from users u where id = $1`, [id],
  ))!;
  const me: Me = { id, role: u.role, name: u.name, phone: u.phone, mustChangePassword: u.must_change_password, unread: u.unread };
  if (u.role === 'patient') {
    const p = (await db.one('select * from patients where user_id = $1', [id]))!;
    me.patient = {
      focus: p.focus, birthYear: p.birth_year, moodReminder: p.mood_reminder, moodReminderMin: p.mood_reminder_min,
      taskReminder: p.task_reminder, taskReminderMin: p.task_reminder_min, appointmentReminder: p.appointment_reminder,
    };
  } else {
    const t = (await db.one('select room_url from therapists where user_id = $1', [id]))!;
    me.therapist = { ...(await listTherapists(db)).find((x) => x.id === id)!, roomUrl: t.room_url };
  }
  return me;
}

export async function createPatient(db: Db, p: { name: string; phone: string; password: string; birthYear: number | null; focus: string[]; therapistId: string; temporary: boolean }): Promise<string> {
  const hash = await hashPassword(p.password);
  return db.tx(async (tx) => {
    const user = await tx.one<{ id: string }>(
      `insert into users (role, phone, name, password_hash, must_change_password) values ('patient', $1, $2, $3, $4) on conflict (phone) do nothing returning id`,
      [p.phone, p.name, hash, p.temporary],
    );
    // Deliberately does not say whether an account exists: that alone is sensitive here.
    if (!user) throw new ApiError(409, 'conflict', 'ثبت‌نام با این شماره ممکن نیست. اگر پیش‌تر حساب ساخته‌اید، وارد شوید.');
    await tx.q('insert into patients (user_id, birth_year, focus) values ($1, $2, $3::jsonb)', [user.id, p.birthYear, JSON.stringify(p.focus)]);
    await tx.q('insert into care_access (patient_id, therapist_id) values ($1, $2)', [user.id, p.therapistId]);
    return user.id;
  });
}

export async function authRoutes(app: FastifyInstance) {
  const { db } = app;
  const strict = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

  app.get('/meta', async () => ({ demo: config.demo ? DEMO_ACCOUNTS : null, therapists: await listTherapists(db) }));

  app.post('/auth/login', strict, async (req, reply) => {
    const body = parse(z.object({ phone: zPhone, password: z.string().min(1).max(200), client: zClient }), req.body);
    const user = await db.one('select id, password_hash, active, locked_until from users where phone = $1', [body.phone]);
    if (user?.locked_until && user.locked_until > new Date()) {
      throw new ApiError(429, 'locked', 'به دلیل چند تلاش ناموفق، ورود تا ۱۵ دقیقه‌ی دیگر بسته است.');
    }
    if (!(await verifyPassword(body.password, user?.password_hash)) || !user?.active) {
      if (user) {
        await db.q(
          `update users set failed_logins = case when failed_logins + 1 >= $2 then 0 else failed_logins + 1 end,
             locked_until = case when failed_logins + 1 >= $2 then now() + interval '15 minutes' end where id = $1`,
          [user.id, MAX_FAILURES],
        );
      }
      throw new ApiError(401, 'bad_credentials', 'شماره یا رمز عبور درست نیست.');
    }
    await db.q('update users set failed_logins = 0, locked_until = null where id = $1', [user.id]);
    const token = await startSession(db, reply, user.id, body.client);
    return { me: await loadMe(db, user.id), token };
  });

  app.post('/auth/register', strict, async (req, reply) => {
    const body = parse(z.object({
      name: text(80, 2), phone: zPhone, password: zPassword, birthYear: zBirthYear, focus: zFocus, therapistId: z.uuid(),
      consent: z.literal(true, 'برای ساخت حساب، پذیرش شرایط محرمانگی لازم است.'), client: zClient,
    }), req.body);
    const therapist = (await listTherapists(db)).find((t) => t.id === body.therapistId && t.accepting);
    if (!therapist) throw invalid('این درمانگر در حال حاضر مراجع تازه نمی‌پذیرد.');
    const id = await createPatient(db, { ...body, temporary: false });
    await notify(db, { userId: therapist.id, kind: 'account', title: 'مراجع تازه', body: `${body.name} به فهرست مراجعان شما اضافه شد.`, link: `/patients/${id}` });
    await notify(db, { userId: id, kind: 'account', title: 'خوش آمدید', body: 'از ثبت حال امروز شروع کنید؛ کمتر از یک دقیقه طول می‌کشد.', link: '/mood' });
    const token = await startSession(db, reply, id, body.client);
    return { me: await loadMe(db, id), token };
  });

  app.register(async (scope) => {
    guard(scope, { allowTemporaryPassword: true });
    scope.get('/auth/me', async (req) => loadMe(db, req.user.id));
    scope.post('/auth/logout', async (req, reply) => {
      await db.q('delete from sessions where id = $1', [req.user.sessionId]);
      clearSessionCookie(reply);
      return { ok: true };
    });
    scope.post('/auth/logout-others', async (req) => {
      await db.q('delete from sessions where user_id = $1 and id <> $2', [req.user.id, req.user.sessionId]);
      return { ok: true };
    });
    scope.post('/auth/password', strict, async (req) => {
      const body = parse(z.object({ current: z.string().max(200), next: zPassword }), req.body);
      const user = (await db.one('select password_hash from users where id = $1', [req.user.id]))!;
      if (!(await verifyPassword(body.current, user.password_hash))) throw invalid('رمز فعلی درست نیست.');
      if (await verifyPassword(body.next, user.password_hash)) throw invalid('رمز تازه باید با رمز فعلی فرق داشته باشد.');
      await db.q('update users set password_hash = $2, must_change_password = false where id = $1', [req.user.id, await hashPassword(body.next)]);
      await db.q('delete from sessions where user_id = $1 and id <> $2', [req.user.id, req.user.sessionId]);
      return { ok: true };
    });
  });

  app.register(async (scope) => {
    guard(scope);
    scope.get('/therapists', async () => listTherapists(db));
    scope.get('/therapists/:id/slots', async (req) => {
      const { id } = parse(z.object({ id: z.uuid() }), req.params);
      return slotRange(db, id);
    });
    scope.get('/notifications', async (req) =>
      (await db.q('select * from notifications where user_id = $1 order by created_at desc limit 60', [req.user.id])).map((n) => ({
        id: n.id, kind: n.kind, title: n.title, body: n.body, link: n.link, read: n.read_at !== null, at: n.created_at,
      })));
    scope.post('/notifications/read', async (req) => {
      const { id } = parse(z.object({ id: z.uuid().optional() }), req.body ?? {});
      await db.q('update notifications set read_at = now() where user_id = $1 and read_at is null and ($2::uuid is null or id = $2)', [req.user.id, id ?? null]);
      return { ok: true };
    });
    scope.patch('/me', async (req) => {
      const { name } = parse(z.object({ name: text(80, 2) }), req.body);
      await db.q('update users set name = $2 where id = $1', [req.user.id, name]);
      return loadMe(db, req.user.id);
    });
  });
}
