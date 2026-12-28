import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { toLatinDigits } from '@mindset/shared';
import { config } from '../config.ts';

/** AES-256-GCM. Format: v1.<iv>.<tag>.<ciphertext>; the version allows key rotation later. */
export function seal(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', config.dataKey, iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
}
export function unseal(sealed: string | null | undefined): string {
  if (!sealed) return '';
  const [version, iv, tag, body] = sealed.split('.');
  if (version !== 'v1') throw new Error('Unknown ciphertext version');
  const decipher = createDecipheriv('aes-256-gcm', config.dataKey, Buffer.from(iv!, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag!, 'base64url'));
  return decipher.update(Buffer.from(body!, 'base64url'), undefined, 'utf8') + decipher.final('utf8');
}

const derive = promisify(scrypt) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
/** So «۱۲۳» and "123" are the same password whichever keyboard typed it. */
const canonical = (pw: string) => toLatinDigits(pw.normalize('NFKC'));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('base64url')}.${(await derive(canonical(password), salt, 32, COST)).toString('base64url')}`;
}
const DUMMY = `${'A'.repeat(22)}.${'A'.repeat(43)}`;
/** Takes the same time for an unknown user, so timing does not reveal who has an account. */
export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [salt, hash] = (stored ?? DUMMY).split('.');
  const actual = await derive(canonical(password), Buffer.from(salt!, 'base64url'), 32, COST);
  return timingSafeEqual(actual, Buffer.from(hash!, 'base64url')) && stored !== undefined;
}

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const temporaryPassword = () => String(randomInt(1_000_000_000, 10_000_000_000));
