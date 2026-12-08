-- 0016: fetch the chronicle list in one round-trip.
-- The client previously read `chronicles` and `chronicle_members` in parallel
-- and joined them in JS, which doubled the latency on a slow connection.
-- security invoker keeps the RLS policies in charge of what is visible.
create or replace function public.list_chronicles()
returns table (
  id uuid,
  name text,
  gm_id uuid,
  join_code text,
  join_code_updated_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  deleted_at timestamptz,
  role public.chronicle_role,
  is_gm boolean
)
language sql
stable
security invoker
set search_path = public
as $$
  with me as (select (select auth.uid()) as uid)
  select
    c.id,
    c.name,
    c.gm_id,
    c.join_code,
    c.join_code_updated_at,
    c.created_at,
    c.updated_at,
    c.deleted_at,
    coalesce(
      m.role,
      case
        when c.gm_id = me.uid then 'gm'::public.chronicle_role
        else 'player'::public.chronicle_role
      end
    ) as role,
    (c.gm_id = me.uid) as is_gm
  from public.chronicles c
  cross join me
  left join public.chronicle_members m
    on m.chronicle_id = c.id
   and m.user_id = me.uid
  where c.deleted_at is null
  order by c.updated_at desc;
$$;

grant execute on function public.list_chronicles() to authenticated;
