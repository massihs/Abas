import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const envFile = resolve(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const env = process.env;

const production = env.NODE_ENV === 'production';
const dataDir = resolve(root, env.DATA_DIR ?? 'data');

/** The key that encrypts notes, journals and reports. Losing it makes that text unreadable. */
function loadDataKey(): Buffer {
  if (env.DATA_KEY) {
    const key = Buffer.from(env.DATA_KEY, 'base64');
    if (key.length !== 32) throw new Error('DATA_KEY must be 32 bytes, base64 encoded.');
    return key;
  }
  // A throwaway demo keeps its key beside its embedded data: both live and die together.
  if (production && (env.DEMO_MODE !== '1' || env.DATABASE_URL)) throw new Error('DATA_KEY is required in production. Generate one with: openssl rand -base64 32');
  const file = resolve(dataDir, 'dev.key');
  if (!existsSync(file)) {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  }
  return Buffer.from(readFileSync(file, 'utf8'), 'base64');
}

export const config = {
  production,
  port: Number(env.PORT ?? 4000),
  host: env.HOST ?? (production ? '0.0.0.0' : '127.0.0.1'),
  databaseUrl: env.DATABASE_URL ?? null,
  databaseDir: resolve(dataDir, 'pg'),
  mediaDir: resolve(dataDir, 'media'),
  dataKey: loadDataKey(),
  /** Folder of an existing site the app lives in, such as /abas. Empty at the root of a domain. */
  basePath: (env.BASE_PATH ?? '').replace(/^\/*(.*?)\/*$/, (_, p: string) => (p ? `/${p}` : '')),
  /** Seeds sample people and shows one-tap sign-in. Never on by default in production. */
  demo: env.DEMO_MODE ? env.DEMO_MODE === '1' : !production,
  /** Set when a trusted reverse proxy sits in front, so rate limits see the real client address. */
  trustProxy: env.TRUST_PROXY === '1',
  /** Only for trying a production build over plain http on localhost. */
  insecureCookies: env.INSECURE_COOKIES === '1',
  webDir: resolve(root, 'apps/web/dist'),
};
