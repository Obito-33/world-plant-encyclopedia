-- WORLD PLANT ENCYCLOPEDIA
-- Base schema and administrator authorization used by the feature migrations.

begin;

create table if not exists public.plants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  scientific_name text,
  family text,
  category text,
  country text,
  habitat text,
  description text,
  medicinal_uses text,
  lifespan text,
  image_url text,
  translations jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep existing installations compatible when the original plants table was
-- created outside this repository and lacks columns used by the current app.
alter table public.plants add column if not exists id uuid default gen_random_uuid();
alter table public.plants add column if not exists name text;
alter table public.plants add column if not exists scientific_name text;
alter table public.plants add column if not exists family text;
alter table public.plants add column if not exists category text;
alter table public.plants add column if not exists country text;
alter table public.plants add column if not exists habitat text;
alter table public.plants add column if not exists description text;
alter table public.plants add column if not exists medicinal_uses text;
alter table public.plants add column if not exists lifespan text;
alter table public.plants add column if not exists image_url text;
alter table public.plants add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.plants add column if not exists is_published boolean not null default false;
alter table public.plants add column if not exists created_at timestamptz not null default now();
alter table public.plants add column if not exists updated_at timestamptz not null default now();

update public.plants set id = gen_random_uuid() where id is null;
alter table public.plants alter column id set not null;
create unique index if not exists plants_id_uidx on public.plants(id);

create table if not exists public.plant_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.plant_admins enable row level security;
revoke all on public.plant_admins from anon, authenticated;

create or replace function public.is_plant_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from public.plant_admins a where a.user_id = auth.uid()
  );
$function$;

revoke all on function public.is_plant_admin() from public, anon;
grant execute on function public.is_plant_admin() to authenticated;

alter table public.plants enable row level security;
drop policy if exists "Published plants are readable" on public.plants;
create policy "Published plants are readable"
  on public.plants for select to anon, authenticated
  using (is_published = true or public.is_plant_admin());

drop policy if exists "Plant admins manage plants" on public.plants;
create policy "Plant admins manage plants"
  on public.plants for all to authenticated
  using (public.is_plant_admin())
  with check (public.is_plant_admin());

grant select on public.plants to anon, authenticated;
grant insert, update, delete on public.plants to authenticated;

commit;
