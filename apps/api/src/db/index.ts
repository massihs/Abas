import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import pg from 'pg';

type Row = Record<string, any>;
export interface Db {
  q<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = Row>(sql: string, params?: unknown[]): Promise<T | undefined>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}
export interface Database extends Db { exec(sql: string): Promise<void>; close(): Promise<void> }

const DATE_OID = 1082;
const asText = (v: string) => v;

function embedded(client: PGlite): Database {
  const wrap = (c: PGlite | Transaction, tx: Db['tx']): Db => ({
    q: async (sql, params) => (await c.query(sql, params as any[])).rows as any[],
    one: async (sql, params) => (await c.query(sql, params as any[])).rows[0] as any,
    tx,
  });
  const nested = (t: Transaction): Db => {
    const db: Db = wrap(t, (fn) => fn(db));
    return db;
  };
  return {
    ...wrap(client, (fn) => client.transaction((t) => fn(nested(t))) as Promise<any>),
    exec: async (sql) => void (await client.exec(sql)),
    close: () => client.close(),
  };
}

function server(pool: pg.Pool): Database {
  const wrap = (c: pg.Pool | pg.PoolClient, tx: Db['tx']): Db => ({
    q: async (sql, params) => (await c.query(sql, params)).rows,
    one: async (sql, params) => (await c.query(sql, params)).rows[0],
    tx,
  });
  return {
    ...wrap(pool, async (fn) => {
      const client = await pool.connect();
      const db: Db = wrap(client, (inner) => inner(db));
      try {
        await client.query('begin');
        const out = await fn(db);
        await client.query('commit');
        return out;
      } catch (err) {
        await client.query('rollback');
        throw err;
      } finally {
        client.release();
      }
    }),
    exec: async (sql) => void (await pool.query(sql)),
    close: () => pool.end(),
  };
}

/** Postgres when a URL is given, otherwise an embedded Postgres in `dir` (in memory when omitted). */
export async function openDatabase(opts: { url?: string | null; dir?: string }): Promise<Database> {
  let db: Database;
  if (opts.url) {
    pg.types.setTypeParser(DATE_OID, asText);
    const pool = new pg.Pool({ connectionString: opts.url, max: 20 });
    // Hosted databases close idle connections. The pool opens new ones; without a listener the process would exit.
    pool.on('error', (err) => console.warn(`Database connection closed: ${err.message}`));
    db = server(pool);
  } else {
    if (opts.dir) mkdirSync(opts.dir, { recursive: true });
    db = embedded(await PGlite.create({ dataDir: opts.dir, parsers: { [DATE_OID]: asText } }));
  }
  await migrate(db);
  return db;
}

async function migrate(db: Database) {
  await db.exec('create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())');
  const applied = new Set((await db.q<{ name: string }>('select name from migrations')).map((r) => r.name));
  const dir = resolve(import.meta.dirname, 'migrations');
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (applied.has(name)) continue;
    await db.exec(`begin; ${readFileSync(resolve(dir, name), 'utf8')}; insert into migrations (name) values ('${name}'); commit;`);
  }
}
