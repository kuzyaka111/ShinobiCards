-- 0004: character content (techniques, traits, containers, items, statuses)
create table public.character_techniques (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  source_technique_id uuid,
  name text not null,
  rank technique_rank not null,
  difficulty technique_difficulty not null,
  elements text[] not null default '{}',
  skill_keys skill_key[] not null default '{}',
  level int not null default 1 check (level >= 1),
  xp int not null default 0 check (xp >= 0),
  ap_cost int not null default 0 check (ap_cost >= 0),
  chakra_cost int not null default 0 check (chakra_cost >= 0),
  description text,
  effects jsonb not null default '{}'::jsonb,
  sort_order int not null default 0
);

create index character_techniques_character_idx on public.character_techniques (character_id);
create unique index character_techniques_source_uniq
  on public.character_techniques (character_id, source_technique_id)
  where source_technique_id is not null;

create table public.character_traits (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  source_trait_id uuid,
  category trait_kind not null,
  name text not null,
  description text,
  effects jsonb not null default '{}'::jsonb
);

create index character_traits_character_idx on public.character_traits (character_id);

create table public.character_containers (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  name text not null,
  kind container_kind not null default 'other',
  capacity int check (capacity is null or capacity >= 0),
  sort_order int not null default 0
);

create index character_containers_character_idx on public.character_containers (character_id);

create table public.character_items (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  container_id uuid references public.character_containers(id) on delete set null,
  name text not null,
  item_type item_type not null default 'other',
  description text,
  quantity int not null default 1 check (quantity > 0),
  weight numeric(10, 2) not null default 0 check (weight >= 0),
  equipped boolean not null default false,
  modifiers jsonb not null default '{}'::jsonb,
  sort_order int not null default 0
);

create index character_items_character_idx on public.character_items (character_id);
create index character_items_container_idx on public.character_items (container_id);

create table public.character_statuses (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  name text not null,
  kind status_kind not null default 'status',
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index character_statuses_character_idx on public.character_statuses (character_id);

alter table public.character_techniques enable row level security;
alter table public.character_traits enable row level security;
alter table public.character_containers enable row level security;
alter table public.character_items enable row level security;
alter table public.character_statuses enable row level security;
