import { dayOf, fmtRelativeDay, fmtTime, minutesOf, today } from '@mindset/shared';
import type { Db } from '../db/index.ts';
import { notify } from '../lib/notify.ts';
import { tasksOn } from '../lib/store.ts';

/** Safe to run on several servers at once: each reminder has a unique key. */
export async function sendReminders(db: Db, now = new Date()): Promise<void> {
  const day = today(now);
  const minute = minutesOf(now);

  const soon = await db.q(
    `select a.id, a.starts_at, a.patient_id, a.therapist_id, p.appointment_reminder from appointments a join patients p on p.user_id = a.patient_id
      where a.status = 'scheduled' and a.starts_at > $1 and a.starts_at <= $2`, [now, new Date(now.getTime() + 24 * 3_600_000)],
  );
  for (const a of soon) {
    const hours = (a.starts_at.getTime() - now.getTime()) / 3_600_000;
    const stage = hours <= 1 ? '1h' : '24h';
    const key = `${a.id}:${stage}:${a.starts_at.getTime()}`;
    const body = `${fmtRelativeDay(dayOf(a.starts_at), day)}، ساعت ${fmtTime(a.starts_at)}`;
    if (a.appointment_reminder) await notify(db, { userId: a.patient_id, kind: 'appointment', title: 'یادآوری جلسه', body, link: '/appointments', dedupeKey: `appt:p:${key}` });
    if (stage === '1h') await notify(db, { userId: a.therapist_id, kind: 'appointment', title: 'جلسه‌ی پیش رو', body, link: '/appointments', dedupeKey: `appt:t:${key}` });
  }

  const quiet = await db.q<{ user_id: string }>(
    `select p.user_id from patients p join users u on u.id = p.user_id where u.active and p.mood_reminder and p.mood_reminder_min <= $1
       and not exists (select 1 from moods m where m.patient_id = p.user_id and m.day = $2)
       and not exists (select 1 from notifications n where n.dedupe_key = 'mood:' || p.user_id || ':' || $2::text)`, [minute, day],
  );
  for (const p of quiet) await notify(db, { userId: p.user_id, kind: 'mood', title: 'هوای دلتان چطور است؟', body: 'یک دقیقه برای ثبت حال امروز.', link: '/mood', dedupeKey: `mood:${p.user_id}:${day}` });

  const due = await db.q<{ user_id: string }>(
    `select p.user_id from patients p join users u on u.id = p.user_id where u.active and p.task_reminder and p.task_reminder_min <= $1
       and not exists (select 1 from notifications n where n.dedupe_key = 'tasks:' || p.user_id || ':' || $2::text)`, [minute, day],
  );
  for (const p of due) {
    if ((await tasksOn(db, p.user_id, day)).some((t) => !t.done)) {
      await notify(db, { userId: p.user_id, kind: 'task', title: 'تمرین‌های امروز منتظر شما هستند', body: 'حتی یک تمرین کوتاه هم حساب است.', link: '/tasks', dedupeKey: `tasks:${p.user_id}:${day}` });
    }
  }
  await db.q('delete from sessions where expires_at < now()');
}
