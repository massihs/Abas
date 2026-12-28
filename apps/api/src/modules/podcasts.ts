import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, open, rename, rm, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { type Podcast, PODCAST_TOPICS, type PodcastTopic } from '@mindset/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db/index.ts';
import { type AuthUser, guard } from '../lib/auth.ts';
import { ApiError, idParam, invalid, notFound, parse, text } from '../lib/http.ts';

const MAX_AUDIO_BYTES = 150 * 1024 * 1024;

/** Trusts the first bytes of a file, not the type its sender claims. */
async function sniff(path: string): Promise<string | null> {
  const file = await open(path);
  const head = Buffer.alloc(12);
  await file.read(head, 0, 12, 0);
  await file.close();
  const ascii = head.toString('latin1');
  if (ascii.startsWith('ID3') || (head[0] === 0xff && (head[1]! & 0xe6) === 0xe2)) return 'audio/mpeg';
  if (ascii.slice(4, 8) === 'ftyp') return 'audio/mp4';
  if (ascii.startsWith('OggS')) return 'audio/ogg';
  if (ascii.startsWith('RIFF') && ascii.slice(8) === 'WAVE') return 'audio/wav';
  return null;
}

const SELECT = `select p.*, u.name as therapist_name, coalesce(g.seconds, 0) as position, coalesce(g.done, false) as done
  from podcasts p join users u on u.id = p.therapist_id left join podcast_progress g on g.podcast_id = p.id and g.patient_id = $1`;
/** Everyone signed in can hear published episodes; drafts are for their author and the lead. */
const VISIBLE = '(p.published or p.therapist_id = $1 or $2)';
const toPodcast = (r: any, user: AuthUser, withText: boolean): Podcast => ({
  id: r.id, title: r.title, summary: r.summary, topic: r.topic, transcript: withText ? r.transcript : '', cues: withText ? r.cues : null, hasAudio: r.audio_type !== null, seconds: r.seconds, published: r.published,
  therapistName: r.therapist_name, mine: user.role === 'therapist' && (user.isLead || r.therapist_id === user.id), createdAt: r.created_at, position: r.position, done: r.done,
});

export async function podcastRoutes(app: FastifyInstance) {
  const { db, mediaDir } = app;
  const fileOf = (id: string) => resolve(mediaDir, `${id}.audio`);
  guard(app);

  const find = async (user: AuthUser, id: string) => {
    const row = await db.one(`${SELECT} where ${VISIBLE} and p.id = $3`, [user.id, user.isLead, id]);
    if (!row) throw notFound('قسمت');
    return row;
  };
  app.get('/', async (req) => (await db.q(`${SELECT} where ${VISIBLE} order by p.created_at desc`, [req.user.id, req.user.isLead])).map((r) => toPodcast(r, req.user, false)));
  app.get('/:id', async (req) => toPodcast(await find(req.user, idParam(req)), req.user, true));

  app.get('/:id/audio', async (req, reply) => {
    const row = await find(req.user, idParam(req));
    const info = row.audio_type && (await stat(fileOf(row.id)).catch(() => null));
    if (!info) throw notFound('فایل صوتی');
    reply.header('accept-ranges', 'bytes').header('cache-control', 'private, no-cache').type(row.audio_type);
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    if (!range || (!range[1] && !range[2])) return reply.header('content-length', info.size).send(createReadStream(fileOf(row.id)));
    const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (start > end) return reply.status(416).header('content-range', `bytes */${info.size}`).send();
    return reply.status(206).header('content-range', `bytes ${start}-${end}/${info.size}`).header('content-length', end - start + 1).send(createReadStream(fileOf(row.id), { start, end }));
  });

  app.register(async (scope) => {
    guard(scope, { role: 'patient' });
    scope.put('/:id/progress', async (req) => {
      const b = parse(z.object({ seconds: z.number().int().min(0).max(86_400), done: z.boolean() }), req.body);
      const row = await find(req.user, idParam(req));
      await db.q(
        `insert into podcast_progress (podcast_id, patient_id, seconds, done) values ($1, $2, $3, $4)
         on conflict (podcast_id, patient_id) do update set seconds = $3, done = podcast_progress.done or $4, updated_at = now()`,
        [row.id, req.user.id, b.seconds, b.done],
      );
      return { ok: true };
    });
  });

  app.register(async (scope) => {
    guard(scope, { role: 'therapist' });
    const zEpisode = z.object({ title: text(160), summary: text(500, 0), topic: z.enum(Object.keys(PODCAST_TOPICS) as [PodcastTopic, ...PodcastTopic[]]), transcript: text(100_000, 0), published: z.boolean() });
    const own = async (q: Db, user: AuthUser, id: string) => {
      const row = await q.one('select * from podcasts where id = $1 and (therapist_id = $2 or $3)', [id, user.id, user.isLead]);
      if (!row) throw notFound('قسمت');
      return row;
    };
    const requireContent = (published: boolean, transcript: string, audio: string | null) => {
      if (published && !transcript && !audio) throw invalid('برای انتشار، فایل صوتی یا متن قسمت لازم است.');
    };
    scope.post('/', async (req) => {
      const e = parse(zEpisode, req.body);
      // Created as a draft when the audio is still on its way; the client publishes after the upload.
      requireContent(e.published, e.transcript, null);
      return db.one('insert into podcasts (therapist_id, title, summary, topic, transcript, published) values ($1, $2, $3, $4, $5, $6) returning id', [req.user.id, e.title, e.summary, e.topic, e.transcript, e.published]);
    });
    scope.put('/:id', async (req) => {
      const e = parse(zEpisode, req.body);
      const row = await own(db, req.user, idParam(req));
      requireContent(e.published, e.transcript, row.audio_type);
      await db.q('update podcasts set title = $2, summary = $3, topic = $4, transcript = $5, published = $6, cues = case when transcript = $5 then cues end where id = $1', [row.id, e.title, e.summary, e.topic, e.transcript, e.published]);
      return { id: row.id };
    });
    scope.delete('/:id', async (req) => {
      const row = await own(db, req.user, idParam(req));
      await db.q('delete from podcasts where id = $1', [row.id]);
      await rm(fileOf(row.id), { force: true });
      return { ok: true };
    });

    scope.addContentTypeParser(/^(audio\/|application\/octet-stream)/, (_req, payload, done) => done(null, payload));
    scope.put('/:id/audio', { bodyLimit: MAX_AUDIO_BYTES }, async (req) => {
      const { seconds } = parse(z.object({ seconds: z.coerce.number().int().min(0).max(86_400).default(0) }), req.query);
      const row = await own(db, req.user, idParam(req));
      const stream = req.body as NodeJS.ReadableStream | undefined;
      if (typeof stream?.pipe !== 'function') throw invalid('فایل صوتی فرستاده نشد.');
      await mkdir(mediaDir, { recursive: true });
      const temp = `${fileOf(row.id)}.${req.id}.part`;
      let size = 0;
      const limit = new Transform({
        transform(chunk, _enc, done) {
          size += chunk.length;
          done(size > MAX_AUDIO_BYTES ? new ApiError(413, 'too_large', 'حجم فایل نباید بیشتر از ۱۵۰ مگابایت باشد.') : null, chunk);
        },
      });
      try {
        await pipeline(stream, limit, createWriteStream(temp));
        const type = await sniff(temp);
        if (!type) throw invalid('این فایل صوتی پشتیبانی نمی‌شود. قالب‌های رایج مانند ام‌پی‌تری را امتحان کنید.');
        await rename(temp, fileOf(row.id));
        await db.q('update podcasts set audio_type = $2, seconds = $3, cues = null where id = $1', [row.id, type, seconds]);
      } finally {
        await rm(temp, { force: true });
      }
      return { ok: true };
    });
  });
}
