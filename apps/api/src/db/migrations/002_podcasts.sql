create table podcasts (
  id uuid primary key default gen_random_uuid(),
  therapist_id uuid not null references therapists on delete cascade,
  title text not null,
  summary text not null default '',
  topic text not null check (topic in ('anxiety', 'sleep', 'relationships', 'growth', 'mind')),
  transcript text not null default '',
  -- The file itself lives in the media directory, named after this row's id.
  audio_type text,
  seconds int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table podcast_progress (
  podcast_id uuid not null references podcasts on delete cascade,
  patient_id uuid not null references patients on delete cascade,
  seconds int not null default 0,
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (podcast_id, patient_id)
);
