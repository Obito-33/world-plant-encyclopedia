-- WORLD PLANT ENCYCLOPEDIA
-- Scalable anatomy and life-cycle profiles for every current and future plant.
-- Existing verified starter profiles are preserved; other plants receive empty review-needed profiles.

begin;

create table if not exists public.plant_anatomy (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null unique references public.plants(id) on delete cascade,
  growth_form text,
  root_system text,
  stem_structure text,
  leaf_structure text,
  flower_structure text,
  fruit_and_seed text,
  life_cycle_type text,
  life_cycle jsonb not null default '[]'::jsonb,
  biological_notes text,
  source_id uuid,
  language_code text not null default 'en',
  reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plant_anatomy_life_cycle_array check (jsonb_typeof(life_cycle) = 'array')
);


-- The knowledge-library migration creates plant_sources later in filename order.
-- Add the optional source foreign key whenever that table is available.
do $migration$
begin
  if to_regclass('public.plant_sources') is not null and not exists (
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

create index if not exists plant_anatomy_plant_id_idx on public.plant_anatomy(plant_id);
alter table public.plant_anatomy enable row level security;

drop policy if exists "Published plant anatomy is readable" on public.plant_anatomy;
create policy "Published plant anatomy is readable"
  on public.plant_anatomy for select to anon, authenticated
  using (exists (
    select 1 from public.plants p
    where p.id = plant_anatomy.plant_id and p.is_published = true
  ));

drop policy if exists "Plant admins manage plant anatomy" on public.plant_anatomy;
create policy "Plant admins manage plant anatomy"
  on public.plant_anatomy for all to authenticated
  using (public.is_plant_admin())
  with check (public.is_plant_admin());

-- Starter profiles. Content is educational botanical summary, not medical advice.
with data(plant_name, growth_form, root_system, stem_structure, leaf_structure, flower_structure, fruit_and_seed, life_cycle_type, life_cycle, biological_notes, source_title) as (
  values
  (
    'Aloe Vera',
    'Perennial succulent herb forming a compact rosette.',
    'Shallow, fibrous adventitious roots that spread near the soil surface.',
    'Very short, condensed stem; mature plants produce offsets from the base.',
    'Thick, fleshy, lance-shaped leaves with water-storing tissue, toothed margins and a waxy surface.',
    'Tubular yellow to orange flowers arranged on an upright branched flower stalk.',
    'Dry capsules containing small seeds; plants are also commonly propagated by offsets.',
    'Perennial flowering plant; can reproduce by seed and vegetatively by offsets.',
    '["Establishment: a seed germinates in warm, suitable conditions or an offset forms beside the parent plant.","Vegetative growth: the rosette produces new fleshy leaves and may form offsets.","Flowering: mature plants may produce an upright inflorescence under suitable conditions.","Seed formation: pollinated flowers develop capsules containing seeds.","Renewal: the perennial plant continues growing and may produce further offsets."]'::jsonb,
    'Aloe is a CAM succulent adapted to water-limited environments. The clear inner-leaf gel and the yellow latex layer are distinct tissues.',
    'Kew - Aloe vera species profile'
  ),
  (
    'Lotus',
    'Perennial aquatic herb rooted in pond or wetland sediment.',
    'Thick horizontal rhizomes anchor the plant in submerged sediment; fine roots arise from nodes.',
    'Underground creeping rhizome stores reserves; long flexible petioles and flower stalks rise above water.',
    'Large, round, peltate leaves with veins radiating from the point of petiole attachment; leaves may float or stand above water.',
    'Large, showy flowers held above the water, with numerous petals, stamens and a distinctive receptacle.',
    'A characteristic enlarged receptacle bears individual nuts; seeds have a hard coat and can remain viable for long periods.',
    'Perennial aquatic flowering plant; seasonal shoot growth arises from persistent rhizomes.',
    '["Dormancy or resting phase: rhizomes persist in suitable wet sediment during unfavourable periods.","Shoot emergence: buds on the rhizome produce leaves and aerial stalks as conditions warm.","Vegetative growth: leaves expand above or on the water surface and rhizomes extend through sediment.","Flowering and pollination: flowers rise above the water and may be pollinated by insects.","Fruit and seed: nuts develop in the receptacle; seeds can germinate under suitable conditions.","Perennation: rhizomes survive and produce new shoots in a later growing season."]'::jsonb,
    'Nelumbo nucifera is distinct from water lilies (Nymphaea). Its leaves are typically held above water and its fruiting receptacle is distinctive.',
    'Kew - Nelumbo nucifera species profile'
  ),
  (
    'Neem',
    'Large evergreen to briefly deciduous tree, depending on climate and conditions.',
    'Develops a substantial root system with a strong main root and lateral roots.',
    'Woody trunk with branching crown and rough bark on older trees.',
    'Alternate, pinnate leaves with multiple toothed leaflets.',
    'Small, fragrant, usually white flowers borne in branched clusters.',
    'Fleshy oval drupes, usually yellow when ripe, each typically containing a hard seed.',
    'Perennial woody tree; reproduces mainly by seed and may regenerate naturally in suitable climates.',
    '["Seed dispersal: ripe fruits are eaten by animals or collected and seeds reach suitable soil.","Germination: fresh viable seeds germinate when moisture and warmth are adequate.","Seedling establishment: roots develop and the young plant forms its first compound leaves.","Sapling growth: the stem becomes woody and the crown branches.","Maturity: the tree flowers and produces fruits, repeating reproductive cycles over many years."]'::jsonb,
    'Neem is a tropical tree with compound leaves and drupaceous fruits. Leaf shedding can occur under seasonal stress or dry conditions.',
    'Kew - Azadirachta indica species profile'
  ),
  (
    'Rose',
    'Deciduous or evergreen woody shrub, climber or compact plant depending on species and cultivar.',
    'Usually a branched root system; cultivated plants may be grafted onto a separate rootstock.',
    'Woody canes with prickles; new shoots arise from buds on stems or near the base.',
    'Usually alternate, pinnate leaves with serrated leaflets and stipules.',
    'Flowers may be single or many-petalled, with numerous stamens; colour and form vary widely among species and cultivars.',
    'After pollination, some roses develop fleshy hip fruits containing multiple achenes.',
    'Perennial woody plant; seasonal shoot growth, flowering and dormancy vary by species and climate.',
    '["Bud break: dormant buds resume growth when seasonal conditions become favourable.","Shoot and leaf growth: new canes extend and compound leaves develop.","Flowering: buds develop and flowers open; timing and repeat flowering depend on cultivar.","Pollination and fruiting: pollinated flowers may develop rose hips containing seeds.","Rest or continued growth: plants may enter dormancy in cold climates or continue growing in mild climates."]'::jsonb,
    'Rosa is a diverse genus. Flower form, leaf traits, growth habit and flowering season vary considerably among species and cultivated varieties.',
    'RHS - How to grow roses'
  ),
  (
    'Tulsi',
    'Aromatic annual or short-lived perennial herb or subshrub, depending on climate.',
    'Branched fibrous root system.',
    'Erect, branched, often square stems typical of the mint family (Lamiaceae).',
    'Opposite, simple leaves, often aromatic and with toothed margins; leaf shape and colour vary among forms.',
    'Small flowers arranged in terminal or axillary clusters; the flower is bilaterally symmetrical and typical of Lamiaceae.',
    'Small dry fruits separate into nutlets, each containing a seed.',
    'Often grown as an annual in cooler climates and may persist as a perennial in warm frost-free conditions.',
    '["Germination: seeds sprout in warm, moist growing media.","Seedling stage: paired early leaves appear, followed by true opposite leaves.","Vegetative growth: stems branch and aromatic foliage expands.","Flowering: terminal flower clusters form and open; pollinators may visit the flowers.","Seed formation: flowers develop small nutlets containing seeds.","Renewal: seeds disperse and establish new plants; parent plants may persist in warm climates."]'::jsonb,
    'Tulsi (Ocimum tenuiflorum) belongs to the mint family. Its square stems and opposite leaves are useful family-level identification traits.',
    'Kew - Ocimum tenuiflorum species profile'
  )
)
insert into public.plant_anatomy
(plant_id, growth_form, root_system, stem_structure, leaf_structure, flower_structure, fruit_and_seed, life_cycle_type, life_cycle, biological_notes, source_id, reviewed)
select
  p.id, d.growth_form, d.root_system, d.stem_structure, d.leaf_structure,
  d.flower_structure, d.fruit_and_seed, d.life_cycle_type, d.life_cycle,
  d.biological_notes, s.id, false
from data d
join public.plants p on lower(trim(p.name)) = lower(d.plant_name)
left join public.plant_sources s on s.plant_id = p.id and s.title = d.source_title
on conflict (plant_id) do update set
  growth_form = excluded.growth_form,
  root_system = excluded.root_system,
  stem_structure = excluded.stem_structure,
  leaf_structure = excluded.leaf_structure,
  flower_structure = excluded.flower_structure,
  fruit_and_seed = excluded.fruit_and_seed,
  life_cycle_type = excluded.life_cycle_type,
  life_cycle = excluded.life_cycle,
  biological_notes = excluded.biological_notes,
  source_id = excluded.source_id,
  updated_at = now();

-- Ensure every existing plant has a profile row, even when verified content
-- has not yet been researched. Empty profiles are never presented as facts.
insert into public.plant_anatomy (plant_id, reviewed)
select p.id, false
from public.plants p
on conflict (plant_id) do nothing;

-- Automatically create an empty profile whenever an administrator adds a plant.
create or replace function public.create_plant_anatomy_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $plant_profile$
begin
  insert into public.plant_anatomy (plant_id, reviewed)
  values (new.id, false)
  on conflict (plant_id) do nothing;
  return new;
end;
$plant_profile$;

drop trigger if exists plants_create_anatomy_profile on public.plants;
create trigger plants_create_anatomy_profile
after insert on public.plants
for each row execute function public.create_plant_anatomy_profile();

commit;

-- Verify profile coverage for every current plant
select p.name, a.growth_form, jsonb_array_length(a.life_cycle) as life_cycle_stages
from public.plants p
join public.plant_anatomy a on a.plant_id = p.id
order by p.name;
