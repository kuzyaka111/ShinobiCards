-- 0005: archive (techniques, levels, traits, views)
create table public.techniques (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  rank technique_rank not null,
  difficulty technique_difficulty not null,
  elements text[] not null default '{}',
  skill_keys skill_key[] not null default '{}',
  description text,
  is_secret boolean not null default false,
  copied_from uuid references public.techniques(id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index techniques_owner_idx on public.techniques (owner_id);
create index techniques_updated_idx on public.techniques (updated_at desc);
create index techniques_name_trgm_idx on public.techniques using gin (name gin_trgm_ops);

create trigger techniques_set_updated_at
  before update on public.techniques
  for each row execute function public.set_updated_at();

create table public.technique_levels (
  id uuid primary key default gen_random_uuid(),
  technique_id uuid not null references public.techniques(id) on delete cascade,
  level int not null check (level >= 1),
  xp_required int not null default 0 check (xp_required >= 0),
  ap_cost int not null default 0 check (ap_cost >= 0),
  chakra_cost int not null default 0 check (chakra_cost >= 0),
  damage int not null default 0 check (damage >= 0),
  effects jsonb not null default '{}'::jsonb,
  unique (technique_id, level)
);

create table public.traits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  kind trait_kind not null,
  cost int not null default 0,
  description text,
  effects jsonb not null default '{}'::jsonb,
  is_secret boolean not null default false,
  copied_from uuid references public.traits(id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index traits_owner_idx on public.traits (owner_id);
create index traits_updated_idx on public.traits (updated_at desc);
create index traits_name_trgm_idx on public.traits using gin (name gin_trgm_ops);

create trigger traits_set_updated_at
  before update on public.traits
  for each row execute function public.set_updated_at();

alter table public.character_techniques
  add constraint character_techniques_source_fk
  foreign key (source_technique_id) references public.techniques(id) on delete set null;

alter table public.character_traits
  add constraint character_traits_source_fk
  foreign key (source_trait_id) references public.traits(id) on delete set null;

create view public.archive_entries
with (security_invoker = true) as
select 'technique'::archive_type as type, id, owner_id, name, is_secret, updated_at, deleted_at
from public.techniques
union all
select 'character'::archive_type, id, owner_id, name, is_secret, updated_at, deleted_at
from public.characters
where scope = 'archive'
union all
select 'trait'::archive_type, id, owner_id, name, is_secret, updated_at, deleted_at
from public.traits;

create view public.archive_entries_with_source
with (security_invoker = true) as
select e.*, coalesce(p.display_name::text, 'Удалённый пользователь') as source_name
from public.archive_entries e
left join public.profiles p on p.id = e.owner_id;

alter table public.techniques enable row level security;
alter table public.technique_levels enable row level security;
alter table public.traits enable row level security;
