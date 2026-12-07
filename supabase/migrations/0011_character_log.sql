-- 0011: character log and technique application
create table public.character_log_entries (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null default 'system',
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index character_log_entries_character_idx
  on public.character_log_entries (character_id, created_at desc);

alter table public.character_log_entries enable row level security;

create policy character_log_entries_select on public.character_log_entries
  for select to authenticated
  using (public.can_view_character(character_id));

create policy character_log_entries_insert on public.character_log_entries
  for insert to authenticated
  with check (public.can_edit_character(character_id));

create or replace function public.apply_technique(p_character_technique_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_technique public.character_techniques%rowtype;
  v_stats public.character_stats%rowtype;
begin
  select * into v_technique
  from public.character_techniques
  where id = p_character_technique_id;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if not public.can_edit_character(v_technique.character_id) then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_stats
  from public.character_stats
  where character_id = v_technique.character_id
  for update;

  if v_stats.ap_current < v_technique.ap_cost then
    raise exception 'INSUFFICIENT_AP';
  end if;

  if v_stats.chakra_current < v_technique.chakra_cost then
    raise exception 'INSUFFICIENT_CHAKRA';
  end if;

  update public.character_stats
  set ap_current = ap_current - v_technique.ap_cost,
      chakra_current = chakra_current - v_technique.chakra_cost
  where character_id = v_technique.character_id
  returning * into v_stats;

  insert into public.character_log_entries (character_id, actor_id, kind, message, metadata)
  values (
    v_technique.character_id,
    (select auth.uid()),
    'technique',
    format('Применена техника «%s»: −%s ОД, −%s чакры', v_technique.name, v_technique.ap_cost, v_technique.chakra_cost),
    jsonb_build_object(
      'technique_id', v_technique.id,
      'ap_cost', v_technique.ap_cost,
      'chakra_cost', v_technique.chakra_cost
    )
  );

  return jsonb_build_object('stats', to_jsonb(v_stats));
end;
$$;

grant execute on function public.apply_technique(uuid) to authenticated;

alter publication supabase_realtime add table public.character_log_entries;
alter table public.character_log_entries replica identity full;
