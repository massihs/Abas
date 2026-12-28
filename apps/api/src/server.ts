import { buildApp } from './app.ts';
import { config } from './config.ts';
import { openDatabase } from './db/index.ts';
import { seedDemo } from './db/seed.ts';
import { sendReminders } from './jobs/reminders.ts';

const db = await openDatabase({ url: config.databaseUrl, dir: config.databaseDir });
if (config.demo && (await seedDemo(db, config.mediaDir))) console.log('Demo data created.');

const app = await buildApp(db, { log: true });
await app.listen({ port: config.port, host: config.host });
console.log(`API ready on http://${config.host}:${config.port}`);

const tick = () => sendReminders(db).catch((err) => app.log.error({ err }, 'reminders failed'));
void tick();
const timer = setInterval(tick, 60_000);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    clearInterval(timer);
    await app.close();
    await db.close();
    process.exit(0);
  });
}
