import type { Db } from '../db/index.ts';

export interface NewNotification { userId: string; kind: 'appointment' | 'task' | 'mood' | 'report' | 'journal' | 'attention' | 'account'; title: string; body?: string; link?: string; dedupeKey?: string }

/**
 * The single place notifications are created. SMS or push delivery would hook in here.
 * Keep titles and bodies free of clinical detail: they may show on a lock screen.
 */
export async function notify(db: Db, n: NewNotification): Promise<void> {
  await db.q(
    `insert into notifications (user_id, kind, title, body, link, dedupe_key) values ($1, $2, $3, $4, $5, $6) on conflict (dedupe_key) do nothing`,
    [n.userId, n.kind, n.title, n.body ?? '', n.link ?? null, n.dedupeKey ?? null],
  );
}
