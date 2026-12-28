import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { type Database, openDatabase } from '../src/db/index.ts';
import { hashPassword } from '../src/lib/crypto.ts';

export const PASSWORD = 'correct-horse-1405';
let hash: string | undefined;

export interface World { app: FastifyInstance; db: Database; close(): Promise<void> }
/** A fresh database per file. TEST_DATABASE_URL runs the same tests on a real Postgres server. */
export async function world(): Promise<World> {
  const base = process.env.TEST_DATABASE_URL;
  let url: string | undefined;
  if (base) {
    const name = `mindset_test_${process.pid}`;
    const { default: pg } = await import('pg');
    const admin = new pg.Client({ connectionString: base });
    await admin.connect();
    await admin.query(`drop database if exists ${name}`);
    await admin.query(`create database ${name}`);
    await admin.end();
    const u = new URL(base);
    u.pathname = `/${name}`;
    url = u.toString();
  }
  const db = await openDatabase({ url });
  const mediaDir = mkdtempSync(join(tmpdir(), 'mindset-'));
  const app = await buildApp(db, { rateLimit: 10_000, mediaDir });
  return { app, db, close: async () => { await app.close(); await db.close(); rmSync(mediaDir, { recursive: true, force: true }); } };
}

let n = 0;
export async function person(w: World, role: 'patient' | 'therapist', opts: { lead?: boolean; access?: string } = {}) {
  hash ??= await hashPassword(PASSWORD);
  const phone = `0935${String(++n).padStart(7, '0')}`;
  const id = (await w.db.one<{ id: string }>('insert into users (role, phone, name, password_hash) values ($1, $2, $3, $4) returning id', [role, phone, `فرد ${n}`, hash]))!.id;
  if (role === 'therapist') await w.db.q('insert into therapists (user_id, is_lead) values ($1, $2)', [id, opts.lead ?? false]);
  else await w.db.q('insert into patients (user_id) values ($1)', [id]);
  if (opts.access) await w.db.q('insert into care_access (patient_id, therapist_id) values ($1, $2)', [id, opts.access]);
  const res = await call(w, null, 'POST', '/auth/login', { phone, password: PASSWORD, client: 'mobile' });
  return { id, phone, token: res.body.token as string };
}
export async function call(w: World, token: string | null, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, payload?: object) {
  const res = await w.app.inject({ method, url: `/api/v1${path}`, payload, headers: { 'x-mindset-client': 'test', ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  return { status: res.statusCode, body: res.json(), headers: res.headers };
}
