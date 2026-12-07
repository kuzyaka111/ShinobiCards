-- 0014: make INSERT ... RETURNING work under RLS
-- The SELECT policies relied on helper functions that re-read the row being
-- inserted. Those helpers are STABLE, so within the same statement they cannot
-- see the new row yet, and PostgREST's `Prefer: return=representation` failed
-- with "new row violates row-level security policy". Direct column predicates
-- can see the candidate row, so keep them inline.
drop policy chronicles_select on public.chronicles;
create policy chronicles_select on public.chronicles
  for select to authenticated
  using (
    deleted_at is null
    and (
      gm_id = (select auth.uid())
      or public.is_chronicle_member(id)
    )
  );

drop policy characters_select on public.characters;
create policy characters_select on public.characters
  for select to authenticated
  using (
    (scope = 'archive' and (not is_secret or owner_id = (select auth.uid())))
    or (scope = 'chronicle' and public.is_chronicle_member(chronicle_id))
  );
