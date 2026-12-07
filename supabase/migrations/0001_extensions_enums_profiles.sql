-- 0001: extensions, enums, profiles
create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists pg_trgm;

create type archive_type as enum ('technique', 'character', 'trait');
create type character_scope as enum ('archive', 'chronicle');
create type chronicle_role as enum ('gm', 'player');
create type trait_kind as enum ('positive_feature', 'negative_feature', 'special', 'advantage', 'disadvantage');
create type technique_rank as enum ('E', 'D', 'C', 'B', 'A', 'S');
create type technique_difficulty as enum ('elementary', 'easy', 'normal', 'hard', 'extreme', 'impossible');
create type skill_key as enum (
  'ninjutsu', 'genjutsu', 'fuinjutsu', 'taijutsu', 'kenjutsu',
  'shurikenjutsu', 'iryo_ninjutsu', 'senjutsu', 'chakra_control'
);
create type status_kind as enum ('injury', 'status', 'other');
create type item_type as enum ('weapon', 'armor', 'consumable', 'tool', 'material', 'other');
create type container_kind as enum ('belt_pouch', 'backpack', 'other');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name citext not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_len check (char_length(display_name) between 2 and 32)
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  nickname text;
begin
  nickname := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    split_part(new.email, '@', 1)
  );

  if char_length(nickname) < 2 then
    nickname := nickname || '_' || substr(new.id::text, 1, 4);
  end if;
  nickname := left(nickname, 32);

  begin
    insert into public.profiles (id, display_name) values (new.id, nickname);
  exception when unique_violation then
    raise exception 'NICKNAME_TAKEN' using errcode = '23505';
  end;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
