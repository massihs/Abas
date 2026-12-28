import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, PASSWORD, person, world, type World } from './helpers.ts';

let w: World;
let lead: any, other: any, patient: any, stranger: any;
before(async () => {
  w = await world();
  lead = await person(w, 'therapist', { lead: true });
  other = await person(w, 'therapist');
  patient = await person(w, 'patient', { access: other.id });
  stranger = await person(w, 'patient');
});
after(() => w.close());

test('every API route rejects anonymous callers, except the public ones', async () => {
  for (const path of ['/auth/me', '/patient/today', '/therapist/overview', '/notifications', '/therapists', `/therapist/patients/${patient.id}`, '/therapist/team']) {
    assert.equal((await call(w, null, 'GET', path)).status, 401, path);
  }
  assert.equal((await call(w, null, 'GET', '/meta')).status, 200);
});

test('roles cannot reach each other\'s routes', async () => {
  assert.equal((await call(w, patient.token, 'GET', '/therapist/patients')).status, 403);
  assert.equal((await call(w, other.token, 'GET', '/patient/journal')).status, 403);
  assert.equal((await call(w, other.token, 'GET', '/therapist/team')).status, 403);
  assert.equal((await call(w, lead.token, 'GET', '/therapist/team')).status, 200);
});

test('a therapist, even the lead, cannot open a file without the patient\'s consent', async () => {
  for (const sub of ['', '/moods?from=2026-01-01&to=2026-01-02', '/journal', '/notes', '/activities', '/reports', '/report-preview?from=2026-01-01&to=2026-01-02']) {
    assert.equal((await call(w, lead.token, 'GET', `/therapist/patients/${patient.id}${sub}`)).status, 404, `lead ${sub}`);
    assert.equal((await call(w, other.token, 'GET', `/therapist/patients/${patient.id}${sub}`)).status, 200, `own ${sub}`);
  }
  assert.equal((await call(w, lead.token, 'POST', `/therapist/patients/${patient.id}/reset-password`)).status, 404);
});

test('revoking access takes effect at once and is visible to the patient', async () => {
  const p = await person(w, 'patient', { access: other.id });
  assert.equal((await call(w, other.token, 'GET', `/therapist/patients/${p.id}`)).status, 200);
  assert.ok((await call(w, p.token, 'GET', '/patient/access')).body.find((t: any) => t.therapistId === other.id).lastSeen);
  await call(w, p.token, 'PUT', `/patient/access/${other.id}`, { granted: false });
  assert.equal((await call(w, other.token, 'GET', `/therapist/patients/${p.id}`)).status, 404);
  assert.ok(!(await call(w, other.token, 'GET', '/therapist/patients')).body.some((x: any) => x.id === p.id));
});

test('journal entries stay private unless shared, and are never readable by other patients', async () => {
  const secret = 'راز خصوصی من';
  const a = (await call(w, patient.token, 'POST', '/patient/journal', { title: '', body: secret })).body;
  const b = (await call(w, patient.token, 'POST', '/patient/journal', { title: 'عنوان', body: 'قابل دیدن', shared: true })).body;
  const seen = (await call(w, other.token, 'GET', `/therapist/patients/${patient.id}/journal`)).body;
  assert.deepEqual(seen.map((e: any) => e.id), [b.id]);
  assert.equal((await call(w, stranger.token, 'PUT', `/patient/journal/${a.id}`, { title: '', body: 'x' })).status, 404);
  await call(w, stranger.token, 'DELETE', `/patient/journal/${a.id}`);
  assert.equal((await call(w, patient.token, 'GET', '/patient/journal')).body.length, 2);

  const raw = JSON.stringify(await w.db.q('select * from journal'));
  assert.ok(!raw.includes(secret), 'stored text must be encrypted');
});

test('clinical notes are visible only to their author', async () => {
  await w.db.q('insert into care_access (patient_id, therapist_id) values ($1, $2)', [stranger.id, other.id]);
  await w.db.q('insert into care_access (patient_id, therapist_id) values ($1, $2)', [stranger.id, lead.id]);
  const note = (await call(w, other.token, 'POST', `/therapist/patients/${stranger.id}/notes`, { kind: 'session', body: 'یادداشت بالینی' })).body;
  assert.equal((await call(w, other.token, 'GET', `/therapist/patients/${stranger.id}/notes`)).body[0].body, 'یادداشت بالینی');
  assert.deepEqual((await call(w, lead.token, 'GET', `/therapist/patients/${stranger.id}/notes`)).body, []);
  assert.equal((await call(w, lead.token, 'PUT', `/therapist/patients/${stranger.id}/notes/${note.id}`, { kind: 'plan', body: 'x' })).status, 404);
  assert.ok(!JSON.stringify(await w.db.q('select * from clinical_notes')).includes('بالینی'));
});

test('patients cannot touch each other\'s goals and tasks', async () => {
  const day = '2026-01-01';
  const g = (await call(w, patient.token, 'POST', '/patient/goals', { title: 'هدف', target: 3 })).body;
  const t = (await call(w, patient.token, 'POST', '/patient/tasks', { title: 'کار', kind: 'custom', frequency: 'daily', startDay: day })).body;
  assert.equal((await call(w, stranger.token, 'PATCH', `/patient/goals/${g.id}`, { progress: 3 })).status, 404);
  assert.equal((await call(w, stranger.token, 'DELETE', `/patient/tasks/${t.id}`)).status, 404);
});

test('writes without the client header are refused', async () => {
  const res = await w.app.inject({ method: 'POST', url: '/api/v1/auth/logout-others', headers: { authorization: `Bearer ${patient.token}` } });
  assert.equal(res.statusCode, 403);
});

test('web sessions use an http-only cookie and never expose the token', async () => {
  const res = await call(w, null, 'POST', '/auth/login', { phone: patient.phone, password: PASSWORD });
  assert.equal(res.body.token, undefined);
  assert.match(String(res.headers['set-cookie']), /HttpOnly; SameSite=Strict/);
});

test('repeated failures lock the account; Persian digits are accepted', async () => {
  const p = await person(w, 'patient');
  const persian = p.phone.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
  assert.equal((await call(w, null, 'POST', '/auth/login', { phone: persian, password: PASSWORD.replace('1405', '۱۴۰۵') })).status, 200);
  for (let i = 0; i < 6; i++) assert.equal((await call(w, null, 'POST', '/auth/login', { phone: p.phone, password: 'wrong' })).status, 401);
  assert.equal((await call(w, null, 'POST', '/auth/login', { phone: p.phone, password: PASSWORD })).status, 429);
});

test('a temporary password must be replaced before anything else works', async () => {
  const made = (await call(w, other.token, 'POST', '/therapist/patients', { name: 'مراجع تازه', phone: '09361112233', birthYear: null, focus: [] })).body;
  const { token } = (await call(w, null, 'POST', '/auth/login', { phone: '09361112233', password: made.password, client: 'mobile' })).body;
  assert.equal((await call(w, token, 'GET', '/patient/today')).body.error.code, 'password_change_required');
  assert.equal((await call(w, token, 'POST', '/auth/password', { current: made.password, next: 'a-new-password' })).status, 200);
  assert.equal((await call(w, token, 'GET', '/patient/today')).status, 200);
});

test('deactivating a therapist ends their sessions', async () => {
  const t = await person(w, 'therapist');
  await call(w, lead.token, 'PATCH', `/therapist/team/${t.id}`, { active: false });
  assert.equal((await call(w, t.token, 'GET', '/auth/me')).status, 401);
});
