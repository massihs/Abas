import { access, copyFile, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { addDays, type Day, type EmotionId, instant, type ProgramItem, type MoodLevel, today, weekdayOf, isDue, dayRange } from '@mindset/shared';
import { hashPassword, seal } from '../lib/crypto.ts';
import { buildReport, getTasks, openSlots } from '../lib/store.ts';
import { assignProgram } from '../modules/therapist.ts';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demo-accounts.ts';
import type { Database, Db } from './index.ts';
import { SAMPLE_PODCASTS } from './sample-podcasts.ts';

/** Repeatable pseudo-random numbers, so every demo database tells the same story. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const level = (n: number) => clamp(Math.round(n), 1, 5) as MoodLevel;

interface Persona {
  name: string; phone: string; birthYear: number; focus: string[]; days: number;
  /** Mood at the start and end of the period, and how far single days stray from the line. */
  mood: [number, number]; anxiety: [number, number]; sleep: [number, number]; sway: number; logs: number; does: number; program: 0 | 1 | 2 | null; quietDays?: number;
}
const PERSONAS: Persona[] = [
  { name: DEMO_ACCOUNTS[0].name, phone: DEMO_ACCOUNTS[0].phone, birthYear: 1371, focus: ['اضطراب', 'خواب'], days: 74, mood: [2.3, 3.9], anxiety: [4.2, 2.5], sleep: [5.6, 7.2], sway: 1.5, logs: 0.93, does: 0.76, program: 0 },
  { name: 'امیرحسین کریمی', phone: '09120000002', birthYear: 1365, focus: ['استرس شغلی'], days: 60, mood: [3, 3.4], anxiety: [3.8, 3.1], sleep: [6, 6.4], sway: 1.3, logs: 0.8, does: 0.6, program: 0 },
  { name: 'نیلوفر رضایی', phone: '09120000003', birthYear: 1378, focus: ['خلق پایین', 'عزت‌نفس'], days: 48, mood: [3.2, 1.6], anxiety: [3, 3.7], sleep: [6.8, 5.4], sway: 0.7, logs: 0.9, does: 0.42, program: 1 },
  { name: 'محمدرضا احمدی', phone: '09120000004', birthYear: 1359, focus: ['سوگ'], days: 66, mood: [2, 3.1], anxiety: [2.8, 2.4], sleep: [5.8, 6.6], sway: 1.1, logs: 0.7, does: 0.66, program: 1 },
  { name: 'الهام نوری', phone: '09120000005', birthYear: 1374, focus: ['روابط', 'مدیریت خشم'], days: 40, mood: [3.1, 4], anxiety: [3.2, 2.1], sleep: [7, 7.4], sway: 1.2, logs: 0.86, does: 0.84, program: 2 },
  { name: 'پویا شریفی', phone: '09120000006', birthYear: 1381, focus: ['تمرکز', 'خواب'], days: 35, mood: [3, 3.2], anxiety: [3, 3], sleep: [6, 6.1], sway: 1.2, logs: 0.6, does: 0.2, program: 2, quietDays: 7 },
  { name: 'مریم حسینی', phone: '09120000007', birthYear: 1368, focus: ['رشد فردی'], days: 28, mood: [3.8, 4.2], anxiety: [2.2, 1.9], sleep: [7.3, 7.5], sway: 0.9, logs: 0.9, does: 0.88, program: null },
];

const item = (kind: ProgramItem['kind'], refId: string | null, title: string, frequency: ProgramItem['frequency'], weekdays: number[] = [], weeks: [number, number] = [1, 6], note = ''): ProgramItem =>
  ({ kind, refId, title, note, frequency, weekdays, fromWeek: weeks[0], toWeek: weeks[1] });
const PROGRAMS = [
  { title: 'آرام گرفتن', summary: 'شش هفته تمرین برای کاهش تنش روزانه و خواب آسوده‌تر', weeks: 6, items: [
    item('exercise', 'long-exhale', 'بازدم بلند', 'daily', [], [1, 6], 'یک بار صبح، یک بار هر زمان که تنش بالا رفت.'),
    item('exercise', 'thought-record', 'ثبت فکر', 'weekly', [1, 4], [2, 6]),
    item('exercise', 'body-scan', 'اسکن بدن پیش از خواب', 'weekly', [0, 2, 4], [1, 6]),
    item('game', 'schulte', 'جدول تمرکز', 'weekly', [1, 3], [3, 6]),
  ] },
  { title: 'قدم‌های کوچک', summary: 'بازگشت تدریجی به کارهای خوشایند', weeks: 6, items: [
    item('exercise', 'small-step', 'یک قدم کوچک', 'weekly', [0, 2, 4], [1, 6]),
    item('exercise', 'gratitude', 'سه چیز خوب', 'daily', [], [2, 6]),
    item('custom', null, 'پیاده‌روی پانزده‌دقیقه‌ای', 'weekly', [0, 2, 5], [1, 6], 'سرعت مهم نیست؛ بیرون رفتن مهم است.'),
  ] },
  { title: 'گفت‌وگوی روشن', summary: 'چهار هفته تمرین شناخت احساس و بیان نیاز', weeks: 4, items: [
    item('exercise', 'name-emotion', 'نام احساس', 'daily', [], [1, 4]),
    item('exercise', 'i-message', 'گفت‌وگوی بی‌سرزنش', 'weekly', [2], [2, 4]),
    item('exercise', 'other-side', 'از نگاه دیگری', 'weekly', [5], [2, 4]),
  ] },
];

const NOTES = [
  'امروز سر کار جلسه‌ی سختی داشتم ولی قبلش چند نفس آرام کشیدم و کمک کرد.', 'دیر خوابیدم و کل روز خسته بودم.', 'با خواهرم حرف زدم و دلم سبک شد.',
  'بعدازظهر پیاده‌روی رفتم. هوا خوب بود.', 'ذهنم مدام درگیر کارهای عقب‌مانده بود.', 'روز آرامی بود. کتاب خواندم.', 'صبح با دلشوره بیدار شدم، تا ظهر بهتر شد.',
];
const JOURNAL: { ago: number; title: string; body: string; mood: number; shared: boolean }[] = [
  { ago: 1, title: 'سه چیز خوب', mood: 4, shared: true, body: 'چای صبح کنار پنجره.\nاینکه بالاخره به مینا زنگ زدم.\nخوابی که وسط شب بریده نشد.\n\nاین آخری برایم خیلی مهم بود؛ بعد از مدت‌ها.' },
  { ago: 5, title: 'جلسه‌ی کاری', mood: 3, shared: true, body: 'قبل از ارائه همان فکر همیشگی آمد: «الان همه می‌فهمند بلد نیستم.» این بار نوشتمش. وقتی روی کاغذ دیدمش کمتر ترسناک بود. ارائه بی‌نقص نبود، ولی تمام شد و کسی هم چیز بدی نگفت.' },
  { ago: 12, title: '', mood: 2, shared: false, body: 'امروز حوصله‌ی هیچ‌کس را نداشتم. فقط می‌خواستم بنویسم که بعداً یادم بماند این حال هم گذشت.' },
  { ago: 23, title: 'خانه‌ی مادربزرگ', mood: 4, shared: false, body: 'بوی نان و حیاط خیس. یادم رفته بود چقدر آنجا آرامم.' },
];

export async function seedDemo(db: Database, mediaDir: string): Promise<boolean> {
  if (await db.one('select 1 from users limit 1')) {
    await restoreRecordings(db, mediaDir);
    return false;
  }
  const hash = await hashPassword(DEMO_PASSWORD);
  await db.tx((tx) => seed(tx, hash, mediaDir));
  return true;
}

const recording = (name: string) => resolve(import.meta.dirname, 'sample-audio', `${name}.mp3`);

/** Free hosts wipe the disk but not the database, so the sample recordings are put back when they are missing. */
async function restoreRecordings(db: Db, mediaDir: string) {
  await mkdir(mediaDir, { recursive: true });
  for (const p of SAMPLE_PODCASTS) {
    const rows = await db.q<{ id: string }>('select id from podcasts where title = $1 and seconds = $2 and cues is not null', [p.title, p.seconds]);
    for (const { id } of rows) {
      const file = resolve(mediaDir, `${id}.audio`);
      if (!(await access(file).then(() => true, () => false))) await copyFile(recording(p.audio), file);
    }
  }
}

async function seed(db: Db, hash: string, mediaDir: string) {
  const day = today();
  const createUser = async (role: string, phone: string, name: string) =>
    (await db.one<{ id: string }>('insert into users (role, phone, name, password_hash) values ($1, $2, $3, $4) returning id', [role, phone, name, hash]))!.id;

  const therapist = async (name: string, phone: string, t: { lead?: boolean; title: string; bio: string; specialties: string[]; years: number; minutes: number }, rules: [number, number, number][]) => {
    const id = await createUser('therapist', phone, name);
    await db.q('insert into therapists (user_id, is_lead, title, bio, specialties, years, session_minutes) values ($1, $2, $3, $4, $5::jsonb, $6, $7)',
      [id, t.lead ?? false, t.title, t.bio, JSON.stringify(t.specialties), t.years, t.minutes]);
    for (const [weekday, start, end] of rules) await db.q('insert into availability (therapist_id, weekday, start_min, end_min) values ($1, $2, $3, $4)', [id, weekday, start * 60, end * 60]);
    return id;
  };
  // Dr. Abdi is a real person, so no qualifications are invented here; the profile is edited in settings.
  const lead = await therapist(DEMO_ACCOUNTS[1].name, DEMO_ACCOUNTS[1].phone, {
    lead: true, title: 'روان‌درمانگر', years: 0, minutes: 50, specialties: ['سلامت روان', 'حمایت روان‌شناختی', 'رشد فردی'],
    bio: 'همراه شما در مسیر سلامت روان و رشد فردی. جلسه‌ها به‌صورت حضوری و آنلاین برگزار می‌شوند.',
  }, [[0, 10, 14], [0, 16, 20], [1, 16, 20], [2, 10, 14], [2, 16, 20], [3, 16, 20], [4, 10, 14], [5, 10, 13]]);
  const second = await therapist('نگار صالحی', '09120000101', {
    title: 'روان‌شناس، زوج و خانواده', years: 9, minutes: 60, specialties: ['روابط', 'سوگ', 'زوج‌درمانی'],
    bio: 'در جلسه‌ها کمک می‌کنم گفت‌وگوهای دشوار، روشن‌تر و مهربان‌تر پیش بروند.',
  }, [[1, 9, 13], [3, 9, 13], [4, 15, 19]]);
  const third = await therapist('سامان رستگار', '09120000102', {
    title: 'روان‌شناس بالینی', years: 6, minutes: 45, specialties: ['اضطراب', 'خواب', 'تمرکز'],
    bio: 'با رویکرد شناختی-رفتاری و تمرین‌های کوتاه میان جلسه‌ها کار می‌کنم.',
  }, [[0, 15, 20], [2, 15, 20], [4, 9, 13]]);

  await mkdir(mediaDir, { recursive: true });
  const cues = JSON.parse(await readFile(resolve(import.meta.dirname, 'sample-audio/cues.json'), 'utf8')) as Record<string, [number, string][]>;
  for (const [i, p] of SAMPLE_PODCASTS.entries()) {
    const episode = await db.one<{ id: string }>(`insert into podcasts (therapist_id, title, summary, topic, transcript, audio_type, seconds, cues, published, created_at)
      values ($1, $2, $3, $4, $5, 'audio/mpeg', $6, $7, true, $8) returning id`,
      [i % 2 ? second : third, p.title, p.summary, p.topic, p.transcript, p.seconds, JSON.stringify(cues[p.audio]), instant(addDays(day, -3 - i * 7), 600)]);
    await copyFile(recording(p.audio), resolve(mediaDir, `${episode!.id}.audio`));
  }

  const programIds: string[] = [];
  for (const p of PROGRAMS) {
    programIds.push((await db.one<{ id: string }>('insert into programs (therapist_id, title, summary, weeks, items) values ($1, $2, $3, $4, $5::jsonb) returning id', [lead, p.title, p.summary, p.weeks, JSON.stringify(p.items)]))!.id);
  }

  const ids: string[] = [];
  for (const [n, p] of PERSONAS.entries()) {
    const random = rng(1000 + n);
    const id = await createUser('patient', p.phone, p.name);
    ids.push(id);
    await db.q('insert into patients (user_id, birth_year, focus) values ($1, $2, $3::jsonb)', [id, p.birthYear, JSON.stringify(p.focus)]);
    await db.q('insert into care_access (patient_id, therapist_id, granted_at) values ($1, $2, $3)', [id, lead, instant(addDays(day, -p.days), 600)]);
    await seedMoods(db, id, p, random, day);
    if (p.program !== null) await assignProgram(db, lead, id, programIds[p.program]!, addDays(day, p.program === 2 ? -19 : -26));
    await db.q(`insert into tasks (patient_id, created_by, title, kind, frequency, start_day) values ($1, $1, 'هشت لیوان آب', 'custom', 'daily', $2)`, [id, addDays(day, -20)]);
    await seedDone(db, id, p, random, day);
  }

  const sara = ids[0]!;
  await db.q('insert into care_access (patient_id, therapist_id) values ($1, $2)', [ids[3], second]);
  for (const j of JOURNAL) {
    const at = instant(addDays(day, -j.ago), 21 * 60 + 40);
    await db.q('insert into journal (patient_id, title_enc, body_enc, mood, shared, created_at, updated_at) values ($1, $2, $3, $4, $5, $6, $6)', [sara, seal(j.title), seal(j.body), j.mood, j.shared, at]);
  }
  const goal = (patient: string, by: string, title: string, detail: string, target: number, unit: string, progress: number, due: number | null) =>
    db.q('insert into goals (patient_id, created_by, title, detail, target, unit, progress, due_day, status) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      [patient, by, title, detail, target, unit, progress, due === null ? null : addDays(day, due), progress >= target ? 'done' : 'active']);
  await goal(sara, lead, 'خواب پیش از نیمه‌شب', 'بیست شب، نه لزوماً پشت سر هم', 20, 'شب', 13, 18);
  await goal(sara, sara, 'تماس با دوستان قدیمی', '', 5, 'تماس', 3, 30);
  await goal(sara, sara, 'خواندن یک کتاب غیرکاری', '', 12, 'فصل', 12, null);
  await goal(ids[1]!, lead, 'ترک محل کار سر ساعت', 'سه روز در هفته', 12, 'روز', 5, 25);
  await goal(ids[4]!, ids[4]!, 'مکث پیش از پاسخ', '', 15, 'بار', 9, 14);

  // Past sessions fill each patient's history; upcoming ones take genuinely open slots.
  for (const [n, id] of ids.entries()) {
    for (let week = 1; week <= Math.min(6, Math.floor(PERSONAS[n]!.days / 7)); week++) {
      let past = addDays(day, -week * 7 + (n % 5));
      while (past >= day || weekdayOf(past) === 6) past = addDays(past, -1);
      const start = instant(past, (10 + n) * 60);
      const status = week === 3 && n === 5 ? 'no_show' : week === 4 && n === 1 ? 'cancelled' : 'completed';
      await db.q(`insert into appointments (patient_id, therapist_id, starts_at, ends_at, mode, status, cancelled_by, summary_enc) values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, lead, start, new Date(start.getTime() + 50 * 60_000), week % 2 ? 'online' : 'in_person', status, status === 'cancelled' ? 'patient' : null,
          status === 'completed' && id === sara ? seal(week === 1 ? 'درباره‌ی فکرهای پیش از ارائه گفت‌وگو کردیم. تمرین این هفته: ثبت فکر، دو بار.' : 'مرور هفته و ادامه‌ی تمرین تنفس.') : null]);
    }
  }
  const upcoming: [number, number, string, string][] = [[0, 2, 'online', 'مرور برگه‌های ثبت فکر'], [1, 1, 'in_person', ''], [2, 3, 'online', ''], [3, 4, 'in_person', ''], [4, 1, 'online', ''], [6, 5, 'online', '']];
  for (const [n, ahead, mode, topic] of upcoming) {
    const slots = await openSlots(db, lead, addDays(day, ahead), addDays(day, ahead + 7));
    const at = slots[n % 3]!;
    await db.q('insert into appointments (patient_id, therapist_id, starts_at, ends_at, mode, topic_enc) values ($1, $2, $3, $4, $5, $6)', [ids[n], lead, at, new Date(at.getTime() + 50 * 60_000), mode, topic ? seal(topic) : null]);
  }

  await db.q(`insert into clinical_notes (patient_id, therapist_id, kind, body_enc, created_at) values ($1, $2, 'session', $3, $4), ($1, $2, 'plan', $5, $6)`, [
    sara, lead, seal('نمونه‌ی نمایشی: مراجع از فکرهای خودانتقادی پیش از ارائه گفت. تمرین ثبت فکر را مفید می‌داند. ادامه‌ی کار روی شواهد متعادل.'), instant(addDays(day, -6), 1100),
    seal('نمونه‌ی نمایشی: هفته‌ی بعد مرور برگه‌های ثبت فکر و گفت‌وگو درباره‌ی برنامه‌ی خواب.'), instant(addDays(day, -5), 700),
  ]);
  const data = await buildReport(db, sara, addDays(day, -30), addDays(day, -1));
  await db.q('insert into reports (patient_id, therapist_id, from_day, to_day, data_enc, comment_enc, shared, created_at) values ($1, $2, $3, $4, $5, $6, true, $7)',
    [sara, lead, addDays(day, -30), addDays(day, -1), seal(JSON.stringify(data)), seal('پیوستگی شما در ثبت حال و تمرین تنفس چشمگیر بوده است. در جلسه‌ی بعد درباره‌ی الگوی خواب بیشتر صحبت می‌کنیم.'), new Date(Date.now() - 3 * 3_600_000)]);

  for (const [title, body, link, kind, hours] of [
    ['گزارش تازه از درمانگر', 'مرور سی روز گذشته آماده است.', '/progress', 'report', 3], ['تمرین تازه', 'ثبت فکر', '/tasks', 'task', 28],
  ] as const) await db.q('insert into notifications (user_id, kind, title, body, link, created_at) values ($1, $2, $3, $4, $5, $6)', [sara, kind, title, body, link, new Date(Date.now() - hours * 3_600_000)]);
  await db.q('insert into notifications (user_id, kind, title, body, link, created_at) values ($1, $2, $3, $4, $5, $6), ($1, $7, $8, $9, $10, $11)', [
    lead, 'attention', 'نیاز به توجه', 'پرونده‌ی نیلوفر رضایی را ببینید.', `/patients/${ids[2]}`, new Date(Date.now() - 2 * 3_600_000),
    'journal', 'یادداشت هم‌رسانی‌شده', 'سارا محمدی نوشته‌ای را با شما در میان گذاشت.', `/patients/${sara}?tab=journal`, new Date(Date.now() - 20 * 3_600_000)]);
}

async function seedMoods(db: Db, id: string, p: Persona, random: () => number, day: Day) {
  const rows: unknown[] = [];
  for (let i = p.days; i >= 1; i--) {
    if (i <= (p.quietDays ?? 0) || (random() > p.logs && i > 8)) continue;
    const t = 1 - i / p.days;
    const sway = () => (random() - 0.5) * 2 * p.sway;
    const along = ([a, b]: [number, number]) => a + (b - a) * t;
    const sleep = clamp(along(p.sleep) + sway() * 0.9, 3, 10);
    const lift = (sleep - along(p.sleep)) * 0.35;
    const mood = level(along(p.mood) + sway() + lift);
    const anxiety = level(along(p.anxiety) + sway() * 0.8 - (mood - along(p.mood)) * 0.4);
    const pool: EmotionId[] = mood >= 4 ? ['calm', 'hope', 'joy', 'gratitude', 'pride', 'love'] : mood === 3 ? ['calm', 'tired', 'bored', 'hope', 'confused'] : ['sadness', 'tired', 'lonely', 'guilt', 'anxiety', 'longing'];
    const emotions = new Set<EmotionId>([pool[Math.floor(random() * pool.length)]!, pool[Math.floor(random() * pool.length)]!]);
    if (anxiety >= 4) emotions.add('anxiety');
    const d = addDays(day, -i);
    rows.push({ day: d, mood, energy: level(mood * 0.6 + sleep * 0.25 + sway() * 0.5), anxiety, sleep: Math.round(sleep * 2) / 2, emotions: [...emotions], note: random() < 0.25 ? seal(NOTES[Math.floor(random() * NOTES.length)]!) : null, at: instant(d, 1200 + Math.floor(random() * 150)) });
  }
  await db.q(
    `insert into moods (patient_id, day, mood, energy, anxiety, sleep_hours, emotions, note_enc, updated_at)
     select $1, r.day, r.mood, r.energy, r.anxiety, r.sleep, r.emotions, r.note, r.at
       from jsonb_to_recordset($2::jsonb) as r(day date, mood int, energy int, anxiety int, sleep real, emotions jsonb, note text, at timestamptz)`,
    [id, JSON.stringify(rows)],
  );
}

async function seedDone(db: Db, id: string, p: Persona, random: () => number, day: Day) {
  const done: unknown[] = [];
  const activities: unknown[] = [];
  const from = addDays(day, -26);
  for (const t of await getTasks(db, id, from, day)) {
    for (const d of dayRange(from, addDays(day, -1 - (p.quietDays ?? 0)))) {
      if (!isDue(t, d) || random() > p.does) continue;
      done.push({ task: t.id, day: d });
      if (t.kind === 'exercise' || t.kind === 'game') activities.push({ kind: t.kind, ref: t.refId, seconds: 100 + Math.floor(random() * 300), score: t.kind === 'game' ? 45 + Math.floor(random() * 45) : null, day: d, at: instant(d, 960 + Math.floor(random() * 400)) });
    }
  }
  for (const d of dayRange(from, addDays(day, -1 - (p.quietDays ?? 0)))) {
    if (random() < 0.3) activities.push({ kind: 'audio', ref: ['night-rain', 'santur-dawn', 'caspian'][Math.floor(random() * 3)], seconds: 500 + Math.floor(random() * 1200), score: null, day: d, at: instant(d, 1330) });
    if (random() < 0.25) activities.push({ kind: 'game', ref: ['memory', 'stroop', 'lanterns', 'patterns'][Math.floor(random() * 4)], seconds: 60 + Math.floor(random() * 200), score: 40 + Math.floor(random() * 50), day: d, at: instant(d, 800) });
  }
  await db.q(`insert into task_done (task_id, day) select r.task, r.day from jsonb_to_recordset($1::jsonb) as r(task uuid, day date) on conflict do nothing`, [JSON.stringify(done)]);
  await db.q(`insert into activities (patient_id, kind, ref_id, seconds, score, day, at) select $1, r.kind, r.ref, r.seconds, r.score, r.day, r.at
    from jsonb_to_recordset($2::jsonb) as r(kind text, ref text, seconds int, score int, day date, at timestamptz)`, [id, JSON.stringify(activities)]);
}
