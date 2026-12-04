-- 0003: characters, stats, skills
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  code text not null check (char_length(code) between 6 and 12),
  created_by uuid not null references public.profiles(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  scope character_scope not null,
  chronicle_id uuid references public.chronicles(id) on delete cascade,
  archive_character_id uuid references public.characters(id) on delete set null,
  is_npc boolean not null default false,
  abandoned_at timestamptz,
  is_secret boolean not null default false,
  name text not null check (char_length(name) between 1 and 80),
  clan text,
  status text,
  art_path text,
  ryo bigint not null default 0 check (ryo >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint characters_scope_check check (
    (scope = 'archive' and chronicle_id is null and is_npc = false and abandoned_at is null)
    or (scope = 'chronicle' and chronicle_id is not null)
  ),
  constraint characters_archive_link_check check (archive_character_id is null or scope = 'chronicle'),
  constraint characters_secret_check check (not is_secret or scope = 'archive'),
  constraint characters_abandoned_check check (abandoned_at is null or scope = 'chronicle')
);

create index characters_owner_idx on public.characters (owner_id);
create index characters_chronicle_idx on public.characters (chronicle_id) where chronicle_id is not null;
create index characters_updated_idx on public.characters (updated_at desc);
create index characters_name_trgm_idx on public.characters using gin (name gin_trgm_ops);

create unique index characters_archive_code_uniq
  on public.characters (owner_id, code)
  where scope = 'archive' and deleted_at is null;

create trigger characters_set_updated_at
  before update on public.characters
  for each row execute function public.set_updated_at();

create table public.character_stats (
  character_id uuid primary key references public.characters(id) on delete cascade,
  body int not null default 0 check (body >= 0),
  body_xp int not null default 0 check (body_xp >= 0),
  intellect int not null default 0 check (intellect >= 0),
  intellect_xp int not null default 0 check (intellect_xp >= 0),
  perception int not null default 0 check (perception >= 0),
  perception_xp int not null default 0 check (perception_xp >= 0),
  luck int not null default 0 check (luck >= 0),
  luck_xp int not null default 0 check (luck_xp >= 0),
  health_current int not null default 0 check (health_current >= 0),
  health_max int not null default 0 check (health_max >= 0),
  chakra_current int not null default 0 check (chakra_current >= 0),
  chakra_max int not null default 0 check (chakra_max >= 0),
  chakra_regen int not null default 0 check (chakra_regen >= 0),
  yin_current int not null default 0 check (yin_current >= 0),
  yin_max int not null default 0 check (yin_max >= 0),
  yin_regen int not null default 0 check (yin_regen >= 0),
  yang_current int not null default 0 check (yang_current >= 0),
  yang_max int not null default 0 check (yang_max >= 0),
  yang_regen int not null default 0 check (yang_regen >= 0),
  nature_current int not null default 0 check (nature_current >= 0),
  nature_max int not null default 0 check (nature_max >= 0),
  nature_regen int not null default 0 check (nature_regen >= 0),
  ap_current int not null default 0 check (ap_current >= 0),
  ap_max int not null default 0 check (ap_max >= 0),
  reaction_current int not null default 0 check (reaction_current >= 0),
  reaction_max int not null default 0 check (reaction_max >= 0),
  luck_points_current int not null default 0 check (luck_points_current >= 0),
  luck_points_max int not null default 0 check (luck_points_max >= 0),
  version int not null default 0,
  updated_at timestamptz not null default now(),
  constraint stats_health_check check (health_current <= health_max),
  constraint stats_chakra_check check (chakra_current <= chakra_max),
  constraint stats_yin_check check (yin_current <= yin_max),
  constraint stats_yang_check check (yang_current <= yang_max),
  constraint stats_nature_check check (nature_current <= nature_max),
  constraint stats_ap_check check (ap_current <= ap_max),
  constraint stats_reaction_check check (reaction_current <= reaction_max),
  constraint stats_luck_points_check check (luck_points_current <= luck_points_max)
);

create or replace function public.bump_stats_version()
returns trigger
language plpgsql
as $$
begin
  new.version = old.version + 1;
  new.updated_at = now();
  return new;
end;
$$;

create trigger character_stats_bump_version
  before update on public.character_stats
  for each row execute function public.bump_stats_version();

create table public.character_skills (
  character_id uuid not null references public.characters(id) on delete cascade,
  skill_key skill_key not null,
  mod int not null default 1 check (mod >= 0),
  rank int not null default 1 check (rank between 0 and 10),
  xp int not null default 0 check (xp >= 0),
  primary key (character_id, skill_key)
);

create or replace function public.seed_character()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.character_stats (character_id) values (new.id)
  on conflict (character_id) do nothing;

  insert into public.character_skills (character_id, skill_key)
  select new.id, key
  from unnest(enum_range(null::skill_key)) as key
  on conflict do nothing;

  return new;
end;
$$;

create trigger characters_seed_content
  after insert on public.characters
  for each row execute function public.seed_character();

alter table public.characters enable row level security;
alter table public.character_stats enable row level security;
alter table public.character_skills enable row level security;
