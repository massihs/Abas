-- Columns ending in _enc hold AES-256-GCM ciphertext (see lib/crypto.ts).

create table users (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('patient', 'therapist')),
  phone text not null unique,
  name text not null,
  password_hash text not null,
  active boolean not null default true,
  must_change_password boolean not null default false,
  failed_logins int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  token_hash text not null unique,
  client text not null check (client in ('web', 'mobile')),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on sessions (user_id);

create table therapists (
  user_id uuid primary key references users on delete cascade,
  is_lead boolean not null default false,
  title text not null default '',
  bio text not null default '',
  specialties jsonb not null default '[]',
  years int not null default 0,
  session_minutes int not null default 50 check (session_minutes between 20 and 120),
  accepting boolean not null default true,
  room_url text
);

create table patients (
  user_id uuid primary key references users on delete cascade,
  birth_year int,
  focus jsonb not null default '[]',
  mood_reminder boolean not null default true,
  mood_reminder_min int not null default 1260,
  task_reminder boolean not null default true,
  task_reminder_min int not null default 1080,
  appointment_reminder boolean not null default true
);

-- A therapist sees a patient's file only while a row here is not revoked.
create table care_access (
  patient_id uuid not null references patients on delete cascade,
  therapist_id uuid not null references therapists on delete cascade,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (patient_id, therapist_id)
);
create index on care_access (therapist_id) where revoked_at is null;

create table moods (
  patient_id uuid not null references patients on delete cascade,
  day date not null,
  mood int not null check (mood between 1 and 5),
  energy int not null check (energy between 1 and 5),
  anxiety int not null check (anxiety between 1 and 5),
  sleep_hours real check (sleep_hours between 0 and 24),
  emotions jsonb not null default '[]',
  note_enc text,
  updated_at timestamptz not null default now(),
  primary key (patient_id, day)
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients on delete cascade,
  created_by uuid not null references users,
  title text not null,
  detail text not null default '',
  target int not null check (target > 0),
  unit text not null default '',
  progress int not null default 0 check (progress >= 0),
  due_day date,
  status text not null default 'active' check (status in ('active', 'done', 'archived')),
  created_at timestamptz not null default now()
);
create index on goals (patient_id);

create table programs (
  id uuid primary key default gen_random_uuid(),
  therapist_id uuid not null references therapists on delete cascade,
  title text not null,
  summary text not null default '',
  weeks int not null check (weeks between 1 and 26),
  items jsonb not null default '[]',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table program_assignments (
  id uuid primary key default gen_random_uuid(),
  program_id uuid references programs on delete set null,
  patient_id uuid not null references patients on delete cascade,
  therapist_id uuid not null references therapists on delete cascade,
  title text not null,
  summary text not null default '',
  start_day date not null,
  end_day date not null,
  status text not null default 'active' check (status in ('active', 'stopped')),
  created_at timestamptz not null default now()
);
create index on program_assignments (patient_id);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients on delete cascade,
  created_by uuid not null references users,
  assignment_id uuid references program_assignments on delete cascade,
  title text not null,
  note text not null default '',
  kind text not null check (kind in ('exercise', 'game', 'audio', 'journal', 'mood', 'custom')),
  ref_id text,
  frequency text not null check (frequency in ('once', 'daily', 'weekly')),
  weekdays jsonb not null default '[]',
  start_day date not null,
  end_day date,
  created_at timestamptz not null default now()
);
create index on tasks (patient_id, start_day);

create table task_done (
  task_id uuid not null references tasks on delete cascade,
  day date not null,
  done_at timestamptz not null default now(),
  primary key (task_id, day)
);

create table activities (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients on delete cascade,
  kind text not null check (kind in ('exercise', 'game', 'audio')),
  ref_id text not null,
  seconds int not null default 0,
  score int,
  day date not null,
  at timestamptz not null default now()
);
create index on activities (patient_id, day);

create table journal (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients on delete cascade,
  title_enc text not null,
  body_enc text not null,
  mood int check (mood between 1 and 5),
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on journal (patient_id, created_at desc);

create table availability (
  id uuid primary key default gen_random_uuid(),
  therapist_id uuid not null references therapists on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  start_min int not null check (start_min between 0 and 1440),
  end_min int not null,
  check (end_min > start_min and end_min <= 1440)
);
create index on availability (therapist_id);

create table days_off (
  therapist_id uuid not null references therapists on delete cascade,
  day date not null,
  primary key (therapist_id, day)
);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients on delete cascade,
  therapist_id uuid not null references therapists on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  mode text not null check (mode in ('online', 'in_person')),
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled', 'no_show')),
  topic_enc text,
  summary_enc text,
  cancelled_by text check (cancelled_by in ('patient', 'therapist')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index on appointments (therapist_id, starts_at);
create index on appointments (patient_id, starts_at);
create unique index one_booking_per_start on appointments (therapist_id, starts_at) where status = 'scheduled';

-- Private to the therapist who wrote them. No patient route reads this table.
create table clinical_notes (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients on delete cascade,
  therapist_id uuid not null references therapists on delete cascade,
  kind text not null check (kind in ('session', 'observation', 'plan')),
  body_enc text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on clinical_notes (patient_id, therapist_id);

create table reports (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients on delete cascade,
  therapist_id uuid not null references therapists on delete cascade,
  from_day date not null,
  to_day date not null,
  data_enc text not null,
  comment_enc text not null,
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index on reports (patient_id);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  link text,
  dedupe_key text unique,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);

create table audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references users on delete set null,
  patient_id uuid references patients on delete cascade,
  action text not null,
  at timestamptz not null default now()
);
create index on audit_log (patient_id, at desc);
