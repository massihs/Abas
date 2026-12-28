import { existsSync } from 'node:fs';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import serveStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { config } from './config.ts';
import type { Db } from './db/index.ts';
import { ApiError } from './lib/http.ts';
import { authRoutes } from './modules/auth.ts';
import { patientRoutes } from './modules/patient.ts';
import { podcastRoutes } from './modules/podcasts.ts';
import { therapistRoutes } from './modules/therapist.ts';

/** Works whether or not the web server in front already removed the folder from the address. */
const withoutBase = (url: string) => {
  const base = config.basePath;
  if (!base || !url.startsWith(base)) return url;
  const rest = url.slice(base.length);
  return rest === '' || rest.startsWith('?') ? `/${rest}` : rest.startsWith('/') ? rest : url;
};

export async function buildApp(db: Db, opts: { log?: boolean; rateLimit?: number; mediaDir?: string } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.log ? { level: 'warn' } : false, trustProxy: config.trustProxy, rewriteUrl: (req) => withoutBase(req.url!), bodyLimit: 256 * 1024 });
  app.decorate('db', db);
  app.decorate('mediaDir', opts.mediaDir ?? config.mediaDir);
  app.decorateRequest('user', null as any);

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'], fontSrc: ["'self'"],
        connectSrc: ["'self'"], objectSrc: ["'none'"], mediaSrc: ["'self'", 'blob:'], frameAncestors: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"],
        upgradeInsecureRequests: config.production && !config.insecureCookies ? [] : null,
      },
    },
    // In a folder of someone else's site, HTTPS rules for the whole domain are not ours to set.
    hsts: config.production && !config.insecureCookies && !config.basePath,
  });
  await app.register(cookie);
  // Many people can share one address (clinics, mobile carriers), so pages and assets don't count.
  await app.register(rateLimit, { max: opts.rateLimit ?? 1500, timeWindow: '1 minute', allowList: (req) => !req.url.startsWith('/api/') });

  app.setErrorHandler((err: any, req, reply) => {
    const send = (status: number, code: string, message: string) => reply.status(status).send({ error: { code, message } });
    if (err instanceof ApiError) return send(err.status, err.code, err.message);
    if (err instanceof ZodError) {
      // Our own messages are Persian; zod's defaults are English and stay out of the interface.
      const message = err.issues.map((i) => i.message).find((m) => /[\u0600-\u06ff]/.test(m));
      return send(400, 'invalid', message ?? 'بعضی از اطلاعات کامل یا درست نیست.');
    }
    if (err.statusCode === 429) return send(429, 'rate_limited', 'تعداد درخواست‌ها زیاد است. کمی بعد دوباره امتحان کنید.');
    if (err.statusCode === 413) return send(413, 'too_large', 'حجم فایل یا متن بیش از اندازه است.');
    if (err.statusCode && err.statusCode < 500) return send(err.statusCode, 'invalid', 'درخواست درست نیست.');
    req.log.error({ err, url: req.routeOptions.url }, 'unhandled');
    return send(500, 'server', 'مشکلی پیش آمد. لطفاً دوباره امتحان کنید.');
  });

  await app.register(async (api) => {
    api.addHook('onRequest', async (req, reply) => {
      reply.header('cache-control', 'no-store');
      // Browsers cannot send this header cross-site without CORS, which is off. Backs up SameSite cookies.
      if (!['GET', 'HEAD'].includes(req.method) && !req.headers['x-mindset-client']) throw new ApiError(403, 'forbidden', 'درخواست پذیرفته نشد.');
    });
    api.get('/health', async () => ({ ok: true }));
    await api.register(authRoutes);
    await api.register(patientRoutes, { prefix: '/patient' });
    await api.register(therapistRoutes, { prefix: '/therapist' });
    await api.register(podcastRoutes, { prefix: '/podcasts' });
  }, { prefix: '/api/v1' });

  const hasWeb = existsSync(config.webDir);
  if (hasWeb) await app.register(serveStatic, { root: config.webDir, maxAge: '1h' });
  app.setNotFoundHandler((req, reply) => {
    if (hasWeb && req.method === 'GET' && !req.url.startsWith('/api/')) return reply.header('cache-control', 'no-cache').sendFile('index.html', { cacheControl: false });
    return reply.status(404).send({ error: { code: 'not_found', message: 'پیدا نشد.' } });
  });
  return app;
}
