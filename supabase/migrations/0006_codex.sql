-- 0006: codex and codex admin
create table public.codex_categories (
  id uuid primary key default gen_random_uuid(),
  slug citext not null unique,
  title text not null,
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger codex_categories_set_updated_at
  before update on public.codex_categories
  for each row execute function public.set_updated_at();

create table public.codex_entries (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.codex_categories(id) on delete cascade,
  slug citext not null unique,
  title text not null,
  body_md text not null default '',
  meta jsonb not null default '{}'::jsonb,
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

create index codex_entries_category_idx on public.codex_entries (category_id);
create index codex_entries_title_trgm_idx on public.codex_entries using gin (title gin_trgm_ops);

create trigger codex_entries_set_updated_at
  before update on public.codex_entries
  for each row execute function public.set_updated_at();

create table public.platform_settings (
  id boolean primary key default true check (id = true),
  codex_admin_password_hash text not null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, codex_admin_password_hash)
values (true, crypt(gen_random_uuid()::text, gen_salt('bf')))
on conflict (id) do nothing;

create table public.codex_admin_sessions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.codex_admin_attempts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  failed_count int not null default 0 check (failed_count >= 0),
  locked_until timestamptz
);

alter table public.codex_categories enable row level security;
alter table public.codex_entries enable row level security;
alter table public.platform_settings enable row level security;
alter table public.codex_admin_sessions enable row level security;
alter table public.codex_admin_attempts enable row level security;
