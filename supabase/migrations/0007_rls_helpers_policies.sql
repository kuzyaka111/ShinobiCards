-- 0007: RLS helpers and policies
create or replace function public.is_codex_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.codex_admin_sessions s
    where s.user_id = (select auth.uid())
      and s.expires_at > now()
  );
$$;

create or replace function public.is_chronicle_member(p_chronicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.chronicle_members m
    where m.chronicle_id = p_chronicle_id
      and m.user_id = (select auth.uid())
  ) or exists (
    select 1 from public.chronicles c
    where c.id = p_chronicle_id
      and c.gm_id = (select auth.uid())
      and c.deleted_at is null
  );
$$;

create or replace function public.is_chronicle_gm(p_chronicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.chronicles c
    where c.id = p_chronicle_id
      and c.gm_id = (select auth.uid())
      and c.deleted_at is null
  );
$$;

create or replace function public.can_view_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.characters ch
    where ch.id = p_character_id
      and (
        (ch.scope = 'archive' and (not ch.is_secret or ch.owner_id = (select auth.uid())))
        or (ch.scope = 'chronicle' and public.is_chronicle_member(ch.chronicle_id))
      )
  );
$$;

create or replace function public.can_edit_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.characters ch
    where ch.id = p_character_id
      and (
        (ch.scope = 'archive' and ch.owner_id = (select auth.uid()))
        or (
          ch.scope = 'chronicle'
          and (
            public.is_chronicle_gm(ch.chronicle_id)
            or (ch.owner_id = (select auth.uid()) and ch.abandoned_at is null)
          )
        )
      )
  );
$$;

-- profiles
create policy profiles_select on public.profiles
  for select to authenticated using (true);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- chronicles
create policy chronicles_select on public.chronicles
  for select to authenticated
  using (deleted_at is null and public.is_chronicle_member(id));

create policy chronicles_insert on public.chronicles
  for insert to authenticated
  with check (gm_id = (select auth.uid()));

create policy chronicles_update_gm on public.chronicles
  for update to authenticated
  using (public.is_chronicle_gm(id))
  with check (public.is_chronicle_gm(id));

create policy chronicles_delete_gm on public.chronicles
  for delete to authenticated
  using (public.is_chronicle_gm(id));

-- chronicle_members
create policy chronicle_members_select on public.chronicle_members
  for select to authenticated
  using (public.is_chronicle_member(chronicle_id));

create policy chronicle_members_insert_self_gm on public.chronicle_members
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and role = 'gm'
    and public.is_chronicle_gm(chronicle_id)
  );

create policy chronicle_members_update_gm on public.chronicle_members
  for update to authenticated
  using (public.is_chronicle_gm(chronicle_id))
  with check (public.is_chronicle_gm(chronicle_id));

create policy chronicle_members_delete_self_or_gm on public.chronicle_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_chronicle_gm(chronicle_id));

-- characters
create policy characters_select on public.characters
  for select to authenticated
  using (public.can_view_character(id));

create policy characters_insert on public.characters
  for insert to authenticated
  with check (
    (
      scope = 'archive'
      and owner_id = (select auth.uid())
      and created_by = (select auth.uid())
    )
    or (
      scope = 'chronicle'
      and public.is_chronicle_member(chronicle_id)
      and (owner_id = (select auth.uid()) or public.is_chronicle_gm(chronicle_id))
    )
  );

create policy characters_update on public.characters
  for update to authenticated
  using (public.can_edit_character(id))
  with check (public.can_edit_character(id));

create policy characters_delete on public.characters
  for delete to authenticated
  using (public.can_edit_character(id));

-- character child tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'character_stats', 'character_skills', 'character_techniques',
    'character_traits', 'character_containers', 'character_items',
    'character_statuses'
  ]
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.can_view_character(character_id))',
      tbl || '_select', tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.can_edit_character(character_id))',
      tbl || '_insert', tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.can_edit_character(character_id)) with check (public.can_edit_character(character_id))',
      tbl || '_update', tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.can_edit_character(character_id))',
      tbl || '_delete', tbl
    );
  end loop;
end;
$$;

-- techniques
create policy techniques_select on public.techniques
  for select to authenticated
  using (not is_secret or owner_id = (select auth.uid()));

create policy techniques_insert on public.techniques
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy techniques_update on public.techniques
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy techniques_delete on public.techniques
  for delete to authenticated
  using (owner_id = (select auth.uid()));

-- technique_levels
create policy technique_levels_select on public.technique_levels
  for select to authenticated
  using (exists (
    select 1 from public.techniques t
    where t.id = technique_id
      and (not t.is_secret or t.owner_id = (select auth.uid()))
  ));

create policy technique_levels_write on public.technique_levels
  for all to authenticated
  using (exists (
    select 1 from public.techniques t
    where t.id = technique_id and t.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.techniques t
    where t.id = technique_id and t.owner_id = (select auth.uid())
  ));

-- traits
create policy traits_select on public.traits
  for select to authenticated
  using (not is_secret or owner_id = (select auth.uid()));

create policy traits_insert on public.traits
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy traits_update on public.traits
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy traits_delete on public.traits
  for delete to authenticated
  using (owner_id = (select auth.uid()));

-- codex
create policy codex_categories_select on public.codex_categories
  for select to authenticated using (true);

create policy codex_categories_write on public.codex_categories
  for all to authenticated
  using (public.is_codex_admin())
  with check (public.is_codex_admin());

create policy codex_entries_select on public.codex_entries
  for select to authenticated
  using (is_published or public.is_codex_admin());

create policy codex_entries_write on public.codex_entries
  for all to authenticated
  using (public.is_codex_admin())
  with check (public.is_codex_admin());

-- codex admin sessions: read own only; writes via security definer RPC
create policy codex_admin_sessions_select_own on public.codex_admin_sessions
  for select to authenticated
  using (user_id = (select auth.uid()));

-- grants
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.archive_entries to authenticated;
grant select on public.archive_entries_with_source to authenticated;

-- gm_code and discord_webhook_url are secrets: players may only read safe columns.
revoke select on public.chronicles from authenticated;
grant select (
  id, name, gm_id, join_code, join_code_updated_at, created_at, updated_at, deleted_at
) on public.chronicles to authenticated;
grant execute on function public.is_codex_admin() to authenticated;
grant execute on function public.is_chronicle_member(uuid) to authenticated;
grant execute on function public.is_chronicle_gm(uuid) to authenticated;
grant execute on function public.can_view_character(uuid) to authenticated;
grant execute on function public.can_edit_character(uuid) to authenticated;
