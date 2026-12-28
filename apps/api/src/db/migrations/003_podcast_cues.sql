-- [[start second, sentence], ...] for recordings whose text follows the voice.
alter table podcasts add column cues jsonb;
