import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { addDays, adherence, fromJalali, isDue, recommend, startOfWeek, today, toJalali, weekdayOf } from '@mindset/shared';
import { seedDemo } from '../src/db/seed.ts';
import { call, person, world, type World } from './helpers.ts';

let w: World;
let t: any, p: any;
before(async () => {
  w = await world();
  t = await person(w, 'therapist');
  p = await person(w, 'patient', { access: t.id });
});
after(() => w.close());
const mood = (m: number) => ({ mood: m, energy: 3, anxiety: 3, sleepHours: 7, emotions: ['calm'], note: 'یادداشت' });

test('jalali dates round-trip, including leap years', () => {
  assert.deepEqual(toJalali('2026-12-28'), { y: 1405, m: 10, d: 7 });
  assert.equal(fromJalali({ y: 1403, m: 12, d: 30 }), '2025-03-20');
  assert.equal(weekdayOf('2026-12-26'), 0);
});

test('task schedules', () => {
  const base = { startDay: '2026-12-26', endDay: null, weekdays: [0, 2] };
  assert.ok(isDue({ ...base, frequency: 'weekly' }, '2026-12-28') && !isDue({ ...base, frequency: 'weekly' }, '2026-12-27'));
  assert.ok(isDue({ ...base, frequency: 'once' }, '2026-12-30') && !isDue({ ...base, frequency: 'once' }, '2026-12-30', ['2026-12-27']));
  assert.deepEqual(adherence({ ...base, frequency: 'weekly' }, ['2026-12-28'], '2026-12-26', '2027-01-01'), { due: 2, done: 1 });
});

test('recommendations explain themselves and skip what is done', () => {
  const r = recommend({ mood: 2, energy: 2, anxiety: 5, sleepHours: 4 }, ['long-exhale']);
  assert.equal(r.length, 3);
  assert.ok(r.every((x) => x.reason) && !r.some((x) => x.refId === 'long-exhale'));
});

test('one mood a day; a second check-in replaces the first and completes a matching task', async () => {
  await call(w, t.token, 'POST', `/therapist/patients/${p.id}/tasks`, { title: 'ثبت حال', kind: 'mood', frequency: 'daily', startDay: today() });
  await call(w, p.token, 'PUT', '/patient/moods/today', mood(2));
  await call(w, p.token, 'PUT', '/patient/moods/today', mood(4));
  const view = (await call(w, p.token, 'GET', '/patient/today')).body;
  assert.equal(view.mood.mood, 4);
  assert.equal(view.week.length, 1);
  assert.equal(view.streak, 1);
  assert.equal(view.tasks[0].done, true);
});

test('finishing an assigned exercise completes the task and shows in the report', async () => {
  await call(w, t.token, 'POST', `/therapist/patients/${p.id}/tasks`, { title: 'بازدم بلند', kind: 'exercise', refId: 'long-exhale', frequency: 'daily', startDay: today() });
  await call(w, p.token, 'POST', '/patient/activities', { kind: 'exercise', refId: 'long-exhale', seconds: 180 });
  const report = (await call(w, p.token, 'GET', '/patient/report?period=week')).body;
  assert.equal(report.from, startOfWeek(today()));
  assert.deepEqual([report.tasks.due, report.tasks.done], [2, 2]);
  assert.equal(report.activities[0].minutes, 3);
});

test('removing a task keeps its history', async () => {
  const day = addDays(today(), -3);
  const row = await w.db.one('insert into tasks (patient_id, created_by, title, kind, frequency, start_day) values ($1, $2, \'x\', \'custom\', \'daily\', $3) returning id', [p.id, t.id, day]);
  await call(w, p.token, 'PUT', `/patient/tasks/${row!.id}/done`, { day, done: true });
  await call(w, t.token, 'DELETE', `/therapist/patients/${p.id}/tasks/${row!.id}`);
  assert.ok(!(await call(w, p.token, 'GET', '/patient/today')).body.tasks.some((x: any) => x.id === row!.id));
  assert.equal((await w.db.q('select 1 from task_done where task_id = $1', [row!.id])).length, 1);
});

test('assigning and stopping a program', async () => {
  const items = [{ kind: 'exercise', refId: 'box', title: 'تنفس', frequency: 'daily', fromWeek: 1, toWeek: 2 }];
  const program = (await call(w, t.token, 'POST', '/therapist/programs', { title: 'برنامه', weeks: 2, items })).body;
  assert.equal((await call(w, t.token, 'POST', '/therapist/programs', { title: 'برنامه', weeks: 1, items })).status, 400);
  await call(w, t.token, 'POST', `/therapist/patients/${p.id}/programs`, { programId: program.id, startDay: today() });
  const [assigned] = (await call(w, p.token, 'GET', '/patient/programs')).body;
  assert.equal(assigned.due, 1);
  await call(w, t.token, 'POST', `/therapist/patients/${p.id}/programs/${assigned.id}/stop`);
  assert.ok(!(await call(w, p.token, 'GET', '/patient/today')).body.tasks.some((x: any) => x.title === 'تنفس'));
});

test('reports reach the patient only when shared', async () => {
  const range = { from: addDays(today(), -6), to: today() };
  await call(w, t.token, 'POST', `/therapist/patients/${p.id}/reports`, { ...range, comment: 'خصوصی', shared: false });
  await call(w, t.token, 'POST', `/therapist/patients/${p.id}/reports`, { ...range, comment: 'برای شما', shared: true });
  assert.deepEqual((await call(w, p.token, 'GET', '/patient/reports')).body.map((r: any) => r.comment), ['برای شما']);
});

test('validation messages are always Persian', async () => {
  const res = await call(w, p.token, 'PUT', '/patient/moods/today', { mood: 9 });
  assert.equal(res.status, 400);
  assert.match(res.body.error.message, /^[\u0600-\u06ff]/);
});

test('demo data seeds once and only into an empty database', async () => {
  assert.equal(await seedDemo(w.db, tmpdir()), false);
  const fresh = process.env.TEST_DATABASE_URL ? null : await world();
  if (!fresh) return;
  const media = mkdtempSync(join(tmpdir(), 'mindset-seed-'));
  assert.equal(await seedDemo(fresh.db, media), true);
  assert.equal(readdirSync(media).length, 4, 'every sample episode has its recording');
  const lost = readdirSync(media)[0]!;
  rmSync(join(media, lost));
  assert.equal(await seedDemo(fresh.db, media), false);
  assert.ok(readdirSync(media).includes(lost), 'a wiped recording comes back');
  rmSync(media, { recursive: true });
  await fresh.close();
});
