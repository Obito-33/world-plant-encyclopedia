-- WORLD PLANT ENCYCLOPEDIA
-- Structured plant knowledge: uses, preparation, cultivation, and traceable sources.
-- Run this migration in the Supabase SQL Editor after reviewing it.

begin;

create table if not exists public.plant_sources (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  source_type text not null default 'reference'
    check (source_type in ('book', 'research', 'database', 'government', 'reference')),
  title text not null,
  authors text,
  publisher text,
  publication_year integer,
  license text,
  source_url text,
  page_start integer,
  page_end integer,
  citation_note text,
  created_at timestamptz not null default now(),
  constraint plant_sources_valid_pages check (
    (page_start is null or page_start > 0) and
    (page_end is null or page_end > 0) and
    (page_start is null or page_end is null or page_end >= page_start)
  )
);

-- Complete the anatomy source relationship when anatomy ran first.
do $migration$
begin
  if to_regclass('public.plant_anatomy') is not null and not exists (
    select 1 from pg_constraint
    where conname = 'plant_anatomy_source_id_fkey'
      and conrelid = 'public.plant_anatomy'::regclass
  ) then
    alter table public.plant_anatomy
      add constraint plant_anatomy_source_id_fkey
      foreign key (source_id) references public.plant_sources(id) on delete set null;
  end if;
end
$migration$;

create table if not exists public.plant_uses (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  use_category text not null
    check (use_category in ('traditional', 'food', 'ornamental', 'agricultural', 'ecological', 'research', 'clinical')),
  plant_part text,
  use_description text not null,
  condition_or_purpose text,
  evidence_level text not null default 'not_assessed'
    check (evidence_level in ('traditional', 'laboratory', 'animal', 'clinical_limited', 'clinical_established', 'not_assessed')),
  safety_notes text,
  source_id uuid references public.plant_sources(id) on delete set null,
  language_code text not null default 'en',
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.plant_preparations (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  preparation_type text not null
    check (preparation_type in ('culinary', 'traditional', 'household', 'agricultural')),
  title text not null,
  plant_parts text[] not null default '{}',
  ingredients jsonb not null default '[]'::jsonb,
  instructions jsonb not null default '[]'::jsonb,
  serving_or_usage_notes text,
  safety_warnings text,
  source_id uuid references public.plant_sources(id) on delete set null,
  language_code text not null default 'en',
  reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  constraint plant_preparations_ingredients_array check (jsonb_typeof(ingredients) = 'array'),
  constraint plant_preparations_instructions_array check (jsonb_typeof(instructions) = 'array')
);

create table if not exists public.plant_cultivation (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  propagation_methods text[] not null default '{}',
  sowing_season text,
  sowing_depth text,
  seed_spacing text,
  row_spacing text,
  germination_time text,
  soil_texture text,
  soil_ph text,
  drainage text,
  sunlight text,
  watering text,
  temperature_range text,
  climate text,
  fertilizer_notes text,
  growing_steps jsonb not null default '[]'::jsonb,
  harvest_notes text,
  source_id uuid references public.plant_sources(id) on delete set null,
  language_code text not null default 'en',
  reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  constraint plant_cultivation_steps_array check (jsonb_typeof(growing_steps) = 'array')
);

create index if not exists plant_sources_plant_id_idx on public.plant_sources(plant_id);
create index if not exists plant_uses_plant_id_idx on public.plant_uses(plant_id);
create index if not exists plant_uses_category_idx on public.plant_uses(use_category);
create index if not exists plant_preparations_plant_id_idx on public.plant_preparations(plant_id);
create index if not exists plant_cultivation_plant_id_idx on public.plant_cultivation(plant_id);

alter table public.plant_sources enable row level security;
alter table public.plant_uses enable row level security;
alter table public.plant_preparations enable row level security;
alter table public.plant_cultivation enable row level security;

drop policy if exists "Published plant sources are readable" on public.plant_sources;
create policy "Published plant sources are readable"
  on public.plant_sources for select to anon, authenticated
  using (exists (
    select 1 from public.plants p
    where p.id = plant_sources.plant_id and p.is_published = true
  ));

drop policy if exists "Published plant uses are readable" on public.plant_uses;
create policy "Published plant uses are readable"
  on public.plant_uses for select to anon, authenticated
  using (exists (
    select 1 from public.plants p
    where p.id = plant_uses.plant_id and p.is_published = true
  ));

drop policy if exists "Published plant preparations are readable" on public.plant_preparations;
create policy "Published plant preparations are readable"
  on public.plant_preparations for select to anon, authenticated
  using (exists (
    select 1 from public.plants p
    where p.id = plant_preparations.plant_id and p.is_published = true
  ));

drop policy if exists "Published plant cultivation is readable" on public.plant_cultivation;
create policy "Published plant cultivation is readable"
  on public.plant_cultivation for select to anon, authenticated
  using (exists (
    select 1 from public.plants p
    where p.id = plant_cultivation.plant_id and p.is_published = true
  ));

drop policy if exists "Plant admins manage plant sources" on public.plant_sources;
create policy "Plant admins manage plant sources"
  on public.plant_sources for all to authenticated
  using (public.is_plant_admin())
  with check (public.is_plant_admin());

drop policy if exists "Plant admins manage plant uses" on public.plant_uses;
create policy "Plant admins manage plant uses"
  on public.plant_uses for all to authenticated
  using (public.is_plant_admin())
  with check (public.is_plant_admin());

drop policy if exists "Plant admins manage plant preparations" on public.plant_preparations;
create policy "Plant admins manage plant preparations"
  on public.plant_preparations for all to authenticated
  using (public.is_plant_admin())
  with check (public.is_plant_admin());

drop policy if exists "Plant admins manage plant cultivation" on public.plant_cultivation;
create policy "Plant admins manage plant cultivation"
  on public.plant_cultivation for all to authenticated
  using (public.is_plant_admin())
  with check (public.is_plant_admin());

comment on table public.plant_sources is
  'Traceable references for plant knowledge, including book page ranges and license metadata.';
comment on table public.plant_uses is
  'Plant uses with explicit evidence classification and safety notes; traditional use is not a proven treatment.';
comment on table public.plant_preparations is
  'Food and other preparation records. Instructions must be reviewed for plant-specific safety.';
comment on table public.plant_cultivation is
  'Plant-specific propagation, sowing, soil, climate, care, and harvest guidance.';

commit;
