import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, person, world, type World } from './helpers.ts';

let w: World;
let author: any, other: any, patient: any;
const episode = { title: 'قسمت اول', summary: '', topic: 'sleep', transcript: '', published: false };
before(async () => {
  w = await world();
  author = await person(w, 'therapist');
  other = await person(w, 'therapist');
  patient = await person(w, 'patient');
});
after(() => w.close());
const upload = (token: string, id: string, payload: Buffer) =>
  w.app.inject({ method: 'PUT', url: `/api/v1/podcasts/${id}/audio?seconds=60`, payload, headers: { authorization: `Bearer ${token}`, 'x-mindset-client': 'test', 'content-type': 'audio/mpeg' } });
const audio = (token: string | null, id: string, range?: string) =>
  w.app.inject({ url: `/api/v1/podcasts/${id}/audio`, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(range ? { range } : {}) } });

test('an episode goes from draft to published, with audio that can be sought', async () => {
  assert.equal((await call(w, author.token, 'POST', '/podcasts', { ...episode, published: true })).status, 400);
  const { id } = (await call(w, author.token, 'POST', '/podcasts', episode)).body;
  assert.equal((await call(w, patient.token, 'GET', `/podcasts/${id}`)).status, 404, 'drafts are hidden');
  assert.equal((await call(w, other.token, 'GET', `/podcasts/${id}`)).status, 404);

  const file = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(997, 7)]);
  assert.equal((await upload(author.token, id, Buffer.from('<script>not audio</script>'))).statusCode, 400);
  assert.equal((await upload(other.token, id, file)).statusCode, 404);
  assert.equal((await upload(patient.token, id, file)).statusCode, 403);
  assert.equal((await upload(author.token, id, file)).statusCode, 200);
  assert.equal((await call(w, author.token, 'PUT', `/podcasts/${id}`, { ...episode, published: true })).status, 200);

  assert.equal((await audio(null, id)).statusCode, 401);
  const whole = await audio(patient.token, id);
  assert.equal(whole.headers['content-type'], 'audio/mpeg');
  assert.deepEqual(whole.rawPayload, file);
  const part = await audio(patient.token, id, 'bytes=0-2');
  assert.deepEqual([part.statusCode, part.body, part.headers['content-range']], [206, 'ID3', 'bytes 0-2/1000']);
  assert.equal((await audio(patient.token, id, 'bytes=5000-')).statusCode, 416);

  await call(w, patient.token, 'PUT', `/podcasts/${id}/progress`, { seconds: 60, done: true });
  await call(w, patient.token, 'PUT', `/podcasts/${id}/progress`, { seconds: 10, done: false });
  const seen = (await call(w, patient.token, 'GET', '/podcasts')).body[0];
  assert.deepEqual([seen.position, seen.done, seen.mine], [10, true, false]);

  assert.equal((await call(w, other.token, 'DELETE', `/podcasts/${id}`)).status, 404);
  assert.equal((await call(w, author.token, 'DELETE', `/podcasts/${id}`)).status, 200);
  assert.equal((await audio(patient.token, id)).statusCode, 404);
});
