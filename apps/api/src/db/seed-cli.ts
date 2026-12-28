import { config } from '../config.ts';
import { openDatabase } from './index.ts';
import { seedDemo } from './seed.ts';

if (config.production && !config.demo) throw new Error('Refusing to add demo data in production. Set DEMO_MODE=1 to override.');
const db = await openDatabase({ url: config.databaseUrl, dir: config.databaseDir });
console.log((await seedDemo(db, config.mediaDir)) ? 'Demo data created.' : 'The database already has users; nothing changed.');
await db.close();
