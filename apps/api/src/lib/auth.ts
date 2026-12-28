import type { Role } from '@mindset/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.ts';
import type { Db } from '../db/index.ts';
import { hashToken, newToken } from './crypto.ts';
import { ApiError, notFound } from './http.ts';

export interface AuthUser { id: string; role: Role; name: string; isLead: boolean; mustChangePassword: boolean; sessionId: string }
declare module 'fastify' {
  interface FastifyRequest { user: AuthUser }
  interface FastifyInstance { db: Db; mediaDir: string }
}

const COOKIE = 'mindset_session';
const LIFETIME_DAYS = { web: 14, mobile: 90 } as const;
const cookieOptions = {
  path: config.basePath || '/', httpOnly: true, sameSite: 'strict' as const, secure: config.production && !config.insecureCookies,
};

export async function startSession(db: Db, reply: FastifyReply, userId: string, client: 'web' | 'mobile'): Promise<string | undefined> {
  const token = newToken();
  const days = LIFETIME_DAYS[client];
  await db.q(
    `insert into sessions (user_id, token_hash, client, expires_at) values ($1, $2, $3, now() + make_interval(days => $4))`,
    [userId, hashToken(token), client, days],
  );
  if (client === 'mobile') return token;
  reply.setCookie(COOKIE, token, { ...cookieOptions, maxAge: days * 86_400 });
}
export const clearSessionCookie = (reply: FastifyReply) => reply.clearCookie(COOKIE, cookieOptions);

async function authenticate(req: FastifyRequest): Promise<AuthUser | null> {
  const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  const token = bearer ?? req.cookies[COOKIE];
  if (!token) return null;
  const db = req.server.db;
  const row = await db.one(
    `select s.id as session_id, s.last_used_at < now() - interval '10 minutes' as stale, u.id, u.role, u.name, u.must_change_password, coalesce(t.is_lead, false) as is_lead
       from sessions s join users u on u.id = s.user_id left join therapists t on t.user_id = u.id
      where s.token_hash = $1 and s.expires_at > now() and u.active`,
    [hashToken(token)],
  );
  if (!row) return null;
  if (row.stale) await db.q('update sessions set last_used_at = now() where id = $1', [row.session_id]);
  return { id: row.id, role: row.role, name: row.name, isLead: row.is_lead, mustChangePassword: row.must_change_password, sessionId: row.session_id };
}

/** Requires a signed-in user, optionally of one role, for every route in the scope. */
export function guard(app: FastifyInstance, opts: { role?: Role; allowTemporaryPassword?: boolean } = {}) {
  app.addHook('preHandler', async (req) => {
    const user = await authenticate(req);
    if (!user) throw new ApiError(401, 'unauthenticated', 'لطفاً دوباره وارد شوید.');
    if (opts.role && user.role !== opts.role) throw new ApiError(403, 'forbidden', 'به این بخش دسترسی ندارید.');
    if (user.mustChangePassword && !opts.allowTemporaryPassword) {
      throw new ApiError(403, 'password_change_required', 'برای ادامه، رمز تازه‌ای انتخاب کنید.');
    }
    req.user = user;
  });
}

export const audit = (db: Db, actorId: string, patientId: string, action: string) =>
  db.q('insert into audit_log (actor_id, patient_id, action) values ($1, $2, $3)', [actorId, patientId, action]);

/**
 * The only gate to a patient's file. Being a therapist, or the lead therapist, is not
 * enough: the patient must currently grant access. Reports 404 so it reveals nothing.
 */
export async function requireAccess(db: Db, user: AuthUser, patientId: string, action: string): Promise<void> {
  const row = await db.one('select 1 from care_access where patient_id = $1 and therapist_id = $2 and revoked_at is null', [patientId, user.id]);
  if (!row) throw notFound('مراجع');
  await audit(db, user.id, patientId, action);
}
export const hasAccess = async (db: Db, therapistId: string, patientId: string) =>
  !!(await db.one('select 1 from care_access where patient_id = $1 and therapist_id = $2 and revoked_at is null', [patientId, therapistId]));
