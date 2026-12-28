import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { addDays, buildSlots, dayOf, instant, minutesOf, today } from '@mindset/shared';
import { sendReminders } from '../src/jobs/reminders.ts';
import { call, person, world, type World } from './helpers.ts';

let w: World;
let t: any, a: any, b: any;
const allWeek = Array.from({ length: 7 }, (_, weekday) => ({ weekday, startMin: 600, endMin: 840 }));
before(async () => {
  w = await world();
  t = await person(w, 'therapist');
  a = await person(w, 'patient', { access: t.id });
  b = await person(w, 'patient');
  assert.equal((await call(w, t.token, 'PUT', '/therapist/availability', { rules: allWeek, daysOff: [addDays(today(), 3)] })).status, 200);
});
after(() => w.close());
const slots = async () => (await call(w, a.token, 'GET', `/therapists/${t.id}/slots`)).body as string[];
const book = (who: any, startsAt: string, extra = {}) => call(w, who.token, 'POST', '/patient/appointments', { therapistId: t.id, startsAt, mode: 'online', grantAccess: false, ...extra });

test('slots follow the working hours in Iran time and skip days off', async () => {
  const s = await slots();
  assert.ok(s.length > 20);
  assert.ok(s.every((x) => minutesOf(x) >= 600 && minutesOf(x) + 50 <= 840));
  assert.ok(!s.some((x) => dayOf(x) === addDays(today(), 3)));
});

test('slots never overlap a busy period', () => {
  const day = '2026-05-02';
  const out = buildSlots({ from: day, to: day, rules: allWeek, daysOff: [], sessionMinutes: 50, notBefore: new Date(0), busy: [{ startsAt: instant(day, 640), endsAt: instant(day, 670) }] });
  assert.deepEqual(out.map(minutesOf), [720, 780]);
});

test('two people cannot book the same time, even at once', async () => {
  const at = (await slots()).at(-1)!;
  const results = await Promise.all([book(a, at), book(b, at)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.ok(!(await slots()).includes(at));
});

test('only offered times can be booked', async () => {
  assert.equal((await book(a, instant(addDays(today(), 5), 1200).toISOString())).status, 409);
  assert.equal((await book(a, instant(addDays(today(), -1), 600).toISOString())).status, 409);
});

test('rescheduling and cancelling free the old time', async () => {
  const [first, second] = (await slots()).filter((s) => dayOf(s) === addDays(today(), 5)) as [string, string];
  const { body } = await book(a, first);
  assert.equal((await call(w, a.token, 'POST', `/patient/appointments/${body.id}/reschedule`, { startsAt: second })).body.startsAt, second);
  assert.ok((await slots()).includes(first));
  assert.equal((await call(w, b.token, 'POST', `/patient/appointments/${body.id}/cancel`)).status, 404);
  assert.equal((await call(w, a.token, 'POST', `/patient/appointments/${body.id}/cancel`)).status, 200);
  assert.ok((await slots()).includes(second));
});

test('booking opens the file only when the patient agrees', async () => {
  const s = (await slots()).filter((x) => dayOf(x) === addDays(today(), 6));
  await book(b, s[0]!);
  assert.equal((await call(w, t.token, 'GET', `/therapist/patients/${b.id}`)).status, 404);
  await book(b, s[1]!, { grantAccess: true });
  assert.equal((await call(w, t.token, 'GET', `/therapist/patients/${b.id}`)).status, 200);
});

test('patients cannot change a session that is about to start', async () => {
  const start = new Date(Date.now() + 5 * 3_600_000);
  const row = await w.db.one('insert into appointments (patient_id, therapist_id, starts_at, ends_at, mode) values ($1, $2, $3, $4, \'online\') returning id', [a.id, t.id, start, new Date(start.getTime() + 3e6)]);
  assert.equal((await call(w, a.token, 'POST', `/patient/appointments/${row!.id}/cancel`)).status, 409);
  assert.equal((await call(w, t.token, 'POST', `/therapist/appointments/${row!.id}/status`, { status: 'completed' })).status, 409);

  await sendReminders(w.db);
  await sendReminders(w.db);
  const reminders = (await call(w, a.token, 'GET', '/notifications')).body.filter((n: any) => n.title === 'یادآوری جلسه');
  assert.equal(reminders.length, 1, 'one reminder, however often the job runs');
});
