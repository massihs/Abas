/** Creates the first lead therapist: npm run create-lead -- "Dr. Abdi" 0912xxxxxxx */
import { normalizePhone } from '@mindset/shared';
import { config } from './config.ts';
import { openDatabase } from './db/index.ts';
import { hashPassword, temporaryPassword } from './lib/crypto.ts';

const [name, rawPhone] = process.argv.slice(2);
const phone = normalizePhone(rawPhone ?? '');
if (!name || !phone) {
  console.error('Usage: npm run create-lead -- "<name>" <mobile number>');
  process.exit(1);
}
const db = await openDatabase({ url: config.databaseUrl, dir: config.databaseDir });
const password = temporaryPassword();
const hash = await hashPassword(password);
await db.tx(async (tx) => {
  const user = await tx.one(`insert into users (role, phone, name, password_hash, must_change_password) values ('therapist', $1, $2, $3, true) returning id`, [phone, name, hash]);
  await tx.q('insert into therapists (user_id, is_lead) values ($1, true)', [user!.id]);
});
console.log(`Created. Temporary password: ${password}`);
await db.close();
