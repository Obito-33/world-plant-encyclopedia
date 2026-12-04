-- WORLD PLANT ENCYCLOPEDIA
-- Structured, source-attributed life-cycle stages for each plant.
-- Existing JSON life-cycle entries are migrated without inventing missing details.

begin;

create table if not exists public.plant_life_cycle_stages (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  stage_order integer not null check (stage_order > 0),
  stage_name text not null,
  stage_description text,
  duration_text text,
  duration_min_days integer check (duration_min_days is null or duration_min_days >= 0),
  duration_max_days integer check (duration_max_days is null or duration_max_days >= 0),
  image_url text,
  image_source_url text,
  image_license text,
  source_id uuid references public.plant_sources(id) on delete set null,
  language_code text not null default 'en',
  reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plant_lifecycle_duration_range check (
    duration_min_days is null or duration_max_days is null or duration_max_days >= duration_min_days
  ),
  constraint plant_lifecycle_stage_unique unique (plant_id, stage_order, language_code)
);

create index if not exists plant_lifecycle_stages_plant_order_idx
  on public.plant_life_cycle_stages (plant_id, language_code, stage_order);

alter table public.plant_life_cycle_stages enable row level security;

drop policy if exists "Published plant life-cycle stages are readable" on public.plant_life_cycle_stages;
create policy "Published plant life-cycle stages are readable"
  on public.plant_life_cycle_stages for select to anon, authenticated
  using (exists (
    select 1 from public.plants p
    where p.id = plant_life_cycle_stages.plant_id and p.is_published = true
  ));

drop policy if exists "Plant admins manage life-cycle stages" on public.plant_life_cycle_stages;
create policy "Plant admins manage life-cycle stages"
  on public.plant_life_cycle_stages for all to authenticated
  using (public.is_plant_admin())
  with check (public.is_plant_admin());

-- Backfill current JSON stages. Existing text is retained as the description;
-- duration and image fields remain empty until supported by a cited source.
insert into public.plant_life_cycle_stages
  (plant_id, stage_order, stage_name, stage_description, language_code, source_id, reviewed)
select
  a.plant_id,
  item.ordinality::integer,
  coalesce(
    nullif(item.stage ->> 'stage_name', ''),
    nullif(item.stage ->> 'name', ''),
    nullif(item.stage ->> 'title', ''),
    'Stage ' || item.ordinality::text
  ),
  case
    when jsonb_typeof(item.stage) = 'string' then trim(both '"' from item.stage::text)
    else coalesce(item.stage ->> 'stage_description', item.stage ->> 'description', item.stage ->> 'details')
  end,
  a.language_code,
  a.source_id,
  false
from public.plant_anatomy a
cross join lateral jsonb_array_elements(a.life_cycle) with ordinality as item(stage, ordinality)
where jsonb_array_length(a.life_cycle) > 0
on conflict (plant_id, stage_order, language_code) do nothing;

commit;

-- Verify migrated stage counts.
select p.name, count(s.id) as lifecycle_stage_count
from public.plants p
left join public.plant_life_cycle_stages s on s.plant_id = p.id
group by p.id, p.name
order by p.name;
