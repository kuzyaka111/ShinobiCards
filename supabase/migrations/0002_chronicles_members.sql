-- 0002: chronicles and members
create table public.chronicles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  gm_id uuid not null references public.profiles(id) on delete restrict,
  join_code text not null unique check (char_length(join_code) between 6 and 12),
  join_code_updated_at timestamptz not null default now(),
  gm_code text not null unique check (char_length(gm_code) between 6 and 12),
  discord_webhook_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index chronicles_gm_id_idx on public.chronicles (gm_id);
create index chronicles_join_code_idx on public.chronicles (join_code);
create index chronicles_gm_code_idx on public.chronicles (gm_code);
create index chronicles_active_idx on public.chronicles (updated_at desc) where deleted_at is null;

create trigger chronicles_set_updated_at
  before update on public.chronicles
  for each row execute function public.set_updated_at();

create table public.chronicle_members (
  chronicle_id uuid not null references public.chronicles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role chronicle_role not null default 'player',
  joined_at timestamptz not null default now(),
  primary key (chronicle_id, user_id)
);

create index chronicle_members_user_idx on public.chronicle_members (user_id);
create unique index chronicle_members_single_gm_idx
  on public.chronicle_members (chronicle_id)
  where role = 'gm';

create or replace function public.mark_abandoned_characters()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.characters
  set abandoned_at = now()
  where chronicle_id = old.chronicle_id
    and owner_id = old.user_id
    and scope = 'chronicle'
    and is_npc = false
    and abandoned_at is null;
  return old;
end;
$$;

create trigger chronicle_members_mark_abandoned
  after delete on public.chronicle_members
  for each row execute function public.mark_abandoned_characters();

alter table public.chronicles enable row level security;
alter table public.chronicle_members enable row level security;
