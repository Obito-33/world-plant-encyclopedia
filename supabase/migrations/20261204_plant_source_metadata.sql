-- WORLD PLANT ENCYCLOPEDIA
-- Source metadata foundation for reliable, deduplicated global plant records.
-- Run this migration in the Supabase SQL Editor.

begin;

alter table public.plants
  add column if not exists gbif_key bigint,
  add column if not exists source_name text,
  add column if not exists source_url text,
  add column if not exists common_names text[] not null default '{}';

create unique index if not exists plants_gbif_key_unique
  on public.plants (gbif_key)
  where gbif_key is not null;

create index if not exists plants_scientific_name_idx
  on public.plants (lower(scientific_name))
  where scientific_name is not null;

comment on column public.plants.gbif_key is
  'Stable GBIF taxon key used to identify and deduplicate imported taxonomic records.';
comment on column public.plants.source_name is
  'Name of the primary source used for this plant record.';
comment on column public.plants.source_url is
  'Direct URL to the primary source record for verification.';
comment on column public.plants.common_names is
  'Verified common names for the plant; may include names in multiple languages.';

commit;
