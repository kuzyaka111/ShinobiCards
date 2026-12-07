-- 0008: RPC functions
create or replace function public.generate_code(p_length int default 8)
returns text
language plpgsql
volatile
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..p_length loop
    result := result || substr(alphabet, floor(random() * length(alphabet))::int + 1, 1);
  end loop;
  return result;
end;
$$;

create or replace function public.join_chronicle(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chronicle public.chronicles%rowtype;
  v_role public.chronicle_role;
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_chronicle
  from public.chronicles
  where join_code = upper(trim(p_code))
    and deleted_at is null;

  if not found then
    raise exception 'CODE_NOT_FOUND';
  end if;

  select role into v_role
  from public.chronicle_members
  where chronicle_id = v_chronicle.id and user_id = (select auth.uid());

  if found then
    return jsonb_build_object('chronicle_id', v_chronicle.id, 'name', v_chronicle.name, 'role', v_role);
  end if;

  insert into public.chronicle_members (chronicle_id, user_id, role)
  values (v_chronicle.id, (select auth.uid()), 'player');

  return jsonb_build_object('chronicle_id', v_chronicle.id, 'name', v_chronicle.name, 'role', 'player');
end;
$$;

create or replace function public.claim_gm(p_chronicle_id uuid, p_gm_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chronicle public.chronicles%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_chronicle
  from public.chronicles
  where id = p_chronicle_id
    and gm_code = upper(trim(p_gm_code))
    and deleted_at is null;

  if not found then
    raise exception 'WRONG_GM_CODE';
  end if;

  update public.chronicle_members
  set role = 'player'
  where chronicle_id = p_chronicle_id
    and role = 'gm'
    and user_id <> (select auth.uid());

  insert into public.chronicle_members (chronicle_id, user_id, role)
  values (p_chronicle_id, (select auth.uid()), 'gm')
  on conflict (chronicle_id, user_id) do update set role = 'gm';

  update public.chronicles set gm_id = (select auth.uid()) where id = p_chronicle_id;

  update public.characters
  set owner_id = (select auth.uid())
  where chronicle_id = p_chronicle_id and is_npc = true;

  return jsonb_build_object('chronicle_id', p_chronicle_id, 'role', 'gm');
end;
$$;

create or replace function public.leave_chronicle(p_chronicle_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  if public.is_chronicle_gm(p_chronicle_id) then
    raise exception 'GM_MUST_TRANSFER';
  end if;

  delete from public.chronicle_members
  where chronicle_id = p_chronicle_id and user_id = (select auth.uid());
end;
$$;

create or replace function public.get_chronicle_settings(p_chronicle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chronicle public.chronicles%rowtype;
begin
  if not public.is_chronicle_gm(p_chronicle_id) then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_chronicle from public.chronicles where id = p_chronicle_id;
  return jsonb_build_object(
    'join_code', v_chronicle.join_code,
    'gm_code', v_chronicle.gm_code,
    'discord_webhook_url', v_chronicle.discord_webhook_url
  );
end;
$$;

create or replace function public.regenerate_join_code(p_chronicle_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if not public.is_chronicle_gm(p_chronicle_id) then
    raise exception 'FORBIDDEN';
  end if;

  loop
    v_code := public.generate_code(8);
    exit when not exists (select 1 from public.chronicles where join_code = v_code);
  end loop;

  update public.chronicles
  set join_code = v_code, join_code_updated_at = now()
  where id = p_chronicle_id;

  return jsonb_build_object('join_code', v_code);
end;
$$;

create or replace function public.apply_resource_delta(
  p_character_id uuid,
  p_field text,
  p_delta int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stats public.character_stats%rowtype;
  v_max_field text;
begin
  if not public.can_edit_character(p_character_id) then
    raise exception 'FORBIDDEN';
  end if;

  if p_field not in (
    'health_current', 'chakra_current', 'yin_current', 'yang_current',
    'nature_current', 'ap_current', 'reaction_current', 'luck_points_current'
  ) then
    raise exception 'INVALID_FIELD';
  end if;

  v_max_field := replace(p_field, '_current', '_max');

  execute format(
    'update public.character_stats set %1$I = greatest(0, least(%2$I, %1$I + $1)) where character_id = $2 returning *',
    p_field, v_max_field
  ) into v_stats using p_delta, p_character_id;

  if v_stats.character_id is null then
    raise exception 'NOT_FOUND';
  end if;

  return to_jsonb(v_stats);
end;
$$;

create or replace function public.assign_character(p_character_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_character public.characters%rowtype;
begin
  select * into v_character from public.characters where id = p_character_id and deleted_at is null;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_character.scope <> 'chronicle' then
    raise exception 'NOT_CHRONICLE_CHARACTER';
  end if;
  if not public.is_chronicle_gm(v_character.chronicle_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not exists (
    select 1 from public.chronicle_members
    where chronicle_id = v_character.chronicle_id and user_id = p_user_id
  ) then
    raise exception 'NOT_MEMBER';
  end if;

  update public.characters
  set owner_id = p_user_id, abandoned_at = null, is_npc = false
  where id = p_character_id
  returning * into v_character;

  return to_jsonb(v_character);
end;
$$;

create or replace function public.make_character_npc(p_character_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_character public.characters%rowtype;
  v_gm uuid;
begin
  select * into v_character from public.characters where id = p_character_id and deleted_at is null;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_character.scope <> 'chronicle' then
    raise exception 'NOT_CHRONICLE_CHARACTER';
  end if;
  if not public.is_chronicle_gm(v_character.chronicle_id) then
    raise exception 'FORBIDDEN';
  end if;

  select gm_id into v_gm from public.chronicles where id = v_character.chronicle_id;

  update public.characters
  set is_npc = true, owner_id = v_gm, abandoned_at = null
  where id = p_character_id
  returning * into v_character;

  return to_jsonb(v_character);
end;
$$;

create or replace function public.return_character_to_player(p_character_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_character public.characters%rowtype;
begin
  select * into v_character from public.characters where id = p_character_id and deleted_at is null;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_character.scope <> 'chronicle' then
    raise exception 'NOT_CHRONICLE_CHARACTER';
  end if;
  if not public.is_chronicle_gm(v_character.chronicle_id) then
    raise exception 'FORBIDDEN';
  end if;
  if not exists (
    select 1 from public.chronicle_members
    where chronicle_id = v_character.chronicle_id and user_id = p_user_id
  ) then
    raise exception 'NOT_MEMBER';
  end if;

  update public.characters
  set owner_id = p_user_id, is_npc = false, abandoned_at = null
  where id = p_character_id
  returning * into v_character;

  return to_jsonb(v_character);
end;
$$;

create or replace function public.copy_character_content(p_source_id uuid, p_target_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_container record;
  v_new_container uuid;
begin
  insert into public.character_stats (
    character_id, body, body_xp, intellect, intellect_xp, perception, perception_xp,
    luck, luck_xp, health_current, health_max, chakra_current, chakra_max, chakra_regen,
    yin_current, yin_max, yin_regen, yang_current, yang_max, yang_regen,
    nature_current, nature_max, nature_regen, ap_current, ap_max,
    reaction_current, reaction_max, luck_points_current, luck_points_max
  )
  select
    p_target_id, body, body_xp, intellect, intellect_xp, perception, perception_xp,
    luck, luck_xp, health_current, health_max, chakra_current, chakra_max, chakra_regen,
    yin_current, yin_max, yin_regen, yang_current, yang_max, yang_regen,
    nature_current, nature_max, nature_regen, ap_current, ap_max,
    reaction_current, reaction_max, luck_points_current, luck_points_max
  from public.character_stats
  where character_id = p_source_id
  on conflict (character_id) do update set
    body = excluded.body,
    body_xp = excluded.body_xp,
    intellect = excluded.intellect,
    intellect_xp = excluded.intellect_xp,
    perception = excluded.perception,
    perception_xp = excluded.perception_xp,
    luck = excluded.luck,
    luck_xp = excluded.luck_xp,
    health_current = excluded.health_current,
    health_max = excluded.health_max,
    chakra_current = excluded.chakra_current,
    chakra_max = excluded.chakra_max,
    chakra_regen = excluded.chakra_regen,
    yin_current = excluded.yin_current,
    yin_max = excluded.yin_max,
    yin_regen = excluded.yin_regen,
    yang_current = excluded.yang_current,
    yang_max = excluded.yang_max,
    yang_regen = excluded.yang_regen,
    nature_current = excluded.nature_current,
    nature_max = excluded.nature_max,
    nature_regen = excluded.nature_regen,
    ap_current = excluded.ap_current,
    ap_max = excluded.ap_max,
    reaction_current = excluded.reaction_current,
    reaction_max = excluded.reaction_max,
    luck_points_current = excluded.luck_points_current,
    luck_points_max = excluded.luck_points_max;

  insert into public.character_skills (character_id, skill_key, mod, rank, xp)
  select p_target_id, skill_key, mod, rank, xp
  from public.character_skills
  where character_id = p_source_id
  on conflict (character_id, skill_key) do update
  set mod = excluded.mod, rank = excluded.rank, xp = excluded.xp;

  delete from public.character_items where character_id = p_target_id;
  delete from public.character_containers where character_id = p_target_id;
  delete from public.character_techniques where character_id = p_target_id;
  delete from public.character_traits where character_id = p_target_id;
  delete from public.character_statuses where character_id = p_target_id;

  insert into public.character_techniques (
    character_id, source_technique_id, name, rank, difficulty, elements, skill_keys,
    level, xp, ap_cost, chakra_cost, description, effects, sort_order
  )
  select
    p_target_id, source_technique_id, name, rank, difficulty, elements, skill_keys,
    level, xp, ap_cost, chakra_cost, description, effects, sort_order
  from public.character_techniques
  where character_id = p_source_id;

  insert into public.character_traits (character_id, source_trait_id, category, name, description, effects)
  select p_target_id, source_trait_id, category, name, description, effects
  from public.character_traits
  where character_id = p_source_id;

  insert into public.character_statuses (character_id, name, kind, description, created_by)
  select p_target_id, name, kind, description, created_by
  from public.character_statuses
  where character_id = p_source_id;

  for v_container in
    select * from public.character_containers where character_id = p_source_id order by sort_order
  loop
    insert into public.character_containers (character_id, name, kind, capacity, sort_order)
    values (p_target_id, v_container.name, v_container.kind, v_container.capacity, v_container.sort_order)
    returning id into v_new_container;

    insert into public.character_items (
      character_id, container_id, name, item_type, description, quantity, weight, equipped, modifiers, sort_order
    )
    select
      p_target_id, v_new_container, name, item_type, description, quantity, weight, equipped, modifiers, sort_order
    from public.character_items
    where character_id = p_source_id and container_id = v_container.id;
  end loop;

  insert into public.character_items (
    character_id, container_id, name, item_type, description, quantity, weight, equipped, modifiers, sort_order
  )
  select
    p_target_id, null, name, item_type, description, quantity, weight, equipped, modifiers, sort_order
  from public.character_items
  where character_id = p_source_id and container_id is null;
end;
$$;

create or replace function public.create_archive_copy_from_character(p_character_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source public.characters%rowtype;
  v_copy_id uuid;
begin
  select * into v_source from public.characters where id = p_character_id and deleted_at is null;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_source.scope <> 'chronicle' then
    raise exception 'NOT_CHRONICLE_CHARACTER';
  end if;
  if not public.can_edit_character(p_character_id) then
    raise exception 'FORBIDDEN';
  end if;
  if v_source.abandoned_at is not null then
    raise exception 'CHARACTER_ABANDONED';
  end if;
  if exists (
    select 1 from public.characters
    where owner_id = v_source.owner_id and code = v_source.code
      and scope = 'archive' and deleted_at is null
  ) then
    raise exception 'ALREADY_EXISTS';
  end if;

  insert into public.characters (
    code, created_by, owner_id, scope, name, clan, status, art_path, ryo, is_secret
  )
  values (
    v_source.code, (select auth.uid()), v_source.owner_id, 'archive',
    v_source.name, v_source.clan, v_source.status, v_source.art_path, v_source.ryo, false
  )
  returning id into v_copy_id;

  perform public.copy_character_content(p_character_id, v_copy_id);

  update public.characters set archive_character_id = v_copy_id where id = p_character_id;

  return jsonb_build_object('archive_character_id', v_copy_id);
end;
$$;

create or replace function public.update_archive_from_character(p_character_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source public.characters%rowtype;
  v_archive_id uuid;
begin
  select * into v_source from public.characters where id = p_character_id and deleted_at is null;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_source.scope <> 'chronicle' then
    raise exception 'NOT_CHRONICLE_CHARACTER';
  end if;
  if not public.can_edit_character(p_character_id) then
    raise exception 'FORBIDDEN';
  end if;
  if v_source.abandoned_at is not null then
    raise exception 'CHARACTER_ABANDONED';
  end if;

  select id into v_archive_id
  from public.characters
  where owner_id = v_source.owner_id and code = v_source.code
    and scope = 'archive' and deleted_at is null
  limit 1;

  if v_archive_id is null then
    raise exception 'ARCHIVE_COPY_NOT_FOUND';
  end if;

  update public.characters
  set name = v_source.name,
      clan = v_source.clan,
      status = v_source.status,
      art_path = v_source.art_path,
      ryo = v_source.ryo
  where id = v_archive_id;

  perform public.copy_character_content(p_character_id, v_archive_id);

  update public.characters set archive_character_id = v_archive_id where id = p_character_id;

  return jsonb_build_object('archive_character_id', v_archive_id);
end;
$$;

create or replace function public.get_character_bundle(p_character_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_character public.characters%rowtype;
begin
  if not public.can_view_character(p_character_id) then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_character from public.characters where id = p_character_id;

  return jsonb_build_object(
    'character', to_jsonb(v_character),
    'permissions', jsonb_build_object(
      'can_edit', public.can_edit_character(p_character_id),
      'is_gm', case
        when v_character.scope = 'chronicle' then public.is_chronicle_gm(v_character.chronicle_id)
        else false
      end
    ),
    'stats', (select to_jsonb(s) from public.character_stats s where s.character_id = p_character_id),
    'skills', coalesce((select jsonb_agg(to_jsonb(s) order by s.skill_key) from public.character_skills s where s.character_id = p_character_id), '[]'::jsonb),
    'techniques', coalesce((select jsonb_agg(to_jsonb(t) order by t.sort_order, t.name) from public.character_techniques t where t.character_id = p_character_id), '[]'::jsonb),
    'traits', coalesce((select jsonb_agg(to_jsonb(t)) from public.character_traits t where t.character_id = p_character_id), '[]'::jsonb),
    'containers', coalesce((select jsonb_agg(to_jsonb(c) order by c.sort_order) from public.character_containers c where c.character_id = p_character_id), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.sort_order) from public.character_items i where i.character_id = p_character_id), '[]'::jsonb),
    'statuses', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at) from public.character_statuses s where s.character_id = p_character_id), '[]'::jsonb)
  );
end;
$$;

create or replace function public.duplicate_archive_entry(p_type archive_type, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_id uuid;
  v_code text;
begin
  if p_type = 'technique' then
    insert into public.techniques (
      owner_id, name, rank, difficulty, elements, skill_keys, description, is_secret, copied_from
    )
    select (select auth.uid()), name || ' (копия)', rank, difficulty, elements, skill_keys, description, is_secret, id
    from public.techniques
    where id = p_id and owner_id = (select auth.uid())
    returning id into v_new_id;

    if v_new_id is null then
      raise exception 'NOT_FOUND';
    end if;

    insert into public.technique_levels (technique_id, level, xp_required, ap_cost, chakra_cost, damage, effects)
    select v_new_id, level, xp_required, ap_cost, chakra_cost, damage, effects
    from public.technique_levels where technique_id = p_id;

  elsif p_type = 'trait' then
    insert into public.traits (owner_id, name, kind, cost, description, effects, is_secret, copied_from)
    select (select auth.uid()), name || ' (копия)', kind, cost, description, effects, is_secret, id
    from public.traits
    where id = p_id and owner_id = (select auth.uid())
    returning id into v_new_id;

    if v_new_id is null then
      raise exception 'NOT_FOUND';
    end if;

  elsif p_type = 'character' then
    loop
      v_code := public.generate_code(8);
      exit when not exists (
        select 1 from public.characters
        where owner_id = (select auth.uid()) and code = v_code and scope = 'archive'
      );
    end loop;

    insert into public.characters (code, created_by, owner_id, scope, name, clan, status, ryo)
    select v_code, (select auth.uid()), (select auth.uid()), 'archive', name || ' (копия)', clan, status, ryo
    from public.characters
    where id = p_id and owner_id = (select auth.uid()) and scope = 'archive'
    returning id into v_new_id;

    if v_new_id is null then
      raise exception 'NOT_FOUND';
    end if;

    perform public.copy_character_content(p_id, v_new_id);
  end if;

  return jsonb_build_object('id', v_new_id);
end;
$$;

create or replace function public.import_archive_entry(p_type archive_type, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_code text;
  v_level jsonb;
  v_name text;
  v_data jsonb;
begin
  if coalesce(p_payload ->> 'schema_version', '') <> '1' then
    raise exception 'UNSUPPORTED_SCHEMA';
  end if;

  -- Accept both the full export envelope ({ schema_version, type, data })
  -- and a bare data object.
  v_data := coalesce(p_payload -> 'data', p_payload);

  if p_type = 'technique' then
    insert into public.techniques (
      owner_id, name, rank, difficulty, elements, skill_keys, description, is_secret
    )
    values (
      (select auth.uid()),
      v_data ->> 'name',
      coalesce((v_data ->> 'rank')::technique_rank, 'E'),
      coalesce((v_data ->> 'difficulty')::technique_difficulty, 'normal'),
      coalesce(array(select jsonb_array_elements_text(v_data -> 'elements')), '{}'::text[]),
      coalesce(array(select jsonb_array_elements_text(v_data -> 'skill_keys'))::skill_key[], '{}'::skill_key[]),
      v_data ->> 'description',
      false
    )
    returning id into v_id;

    for v_level in select * from jsonb_array_elements(coalesce(v_data -> 'levels', '[]'::jsonb))
    loop
      insert into public.technique_levels (technique_id, level, xp_required, ap_cost, chakra_cost, damage, effects)
      values (
        v_id,
        coalesce((v_level ->> 'level')::int, 1),
        coalesce((v_level ->> 'xp_required')::int, 0),
        coalesce((v_level ->> 'ap_cost')::int, 0),
        coalesce((v_level ->> 'chakra_cost')::int, 0),
        coalesce((v_level ->> 'damage')::int, 0),
        coalesce(v_level -> 'effects', '{}'::jsonb)
      );
    end loop;

  elsif p_type = 'trait' then
    insert into public.traits (owner_id, name, kind, cost, description, effects, is_secret)
    values (
      (select auth.uid()),
      v_data ->> 'name',
      coalesce((v_data ->> 'kind')::trait_kind, 'special'),
      coalesce((v_data ->> 'cost')::int, 0),
      v_data ->> 'description',
      coalesce(v_data -> 'effects', '{}'::jsonb),
      false
    )
    returning id into v_id;

  elsif p_type = 'character' then
    v_name := nullif(trim(v_data ->> 'name'), '');
    if v_name is null then
      raise exception 'INVALID_NAME';
    end if;

    -- Imported characters always get a fresh code owned by the importer.
    if exists (
      select 1 from public.characters
      where owner_id = (select auth.uid())
        and scope = 'archive'
        and deleted_at is null
        and lower(name) = lower(v_name)
    ) then
      v_name := left(v_name || ' (импорт)', 80);
    end if;

    loop
      v_code := public.generate_code(8);
      exit when not exists (
        select 1 from public.characters
        where owner_id = (select auth.uid()) and scope = 'archive' and code = v_code
      );
    end loop;

    insert into public.characters (code, created_by, owner_id, scope, name, clan, status, ryo)
    values (
      v_code,
      (select auth.uid()),
      (select auth.uid()),
      'archive',
      v_name,
      v_data ->> 'clan',
      v_data ->> 'status',
      coalesce((v_data ->> 'ryo')::bigint, 0)
    )
    returning id into v_id;
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

-- Returns { ok: true, expires_at } or { ok: false, error, ... }.
-- Wrong-password attempts are recorded and committed, so this function must not
-- raise for a wrong password (an exception would roll the counter back).
create or replace function public.unlock_codex_admin(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_attempts public.codex_admin_attempts%rowtype;
  v_expires timestamptz;
  v_failed int;
  v_locked_until timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_attempts from public.codex_admin_attempts where user_id = (select auth.uid());

  if found and v_attempts.locked_until is not null then
    if v_attempts.locked_until > now() then
      return jsonb_build_object(
        'ok', false,
        'error', 'LOCKED_OUT',
        'locked_until', v_attempts.locked_until
      );
    end if;
    delete from public.codex_admin_attempts where user_id = (select auth.uid());
  end if;

  select codex_admin_password_hash into v_hash from public.platform_settings where id = true;

  if v_hash is null or crypt(p_password, v_hash) <> v_hash then
    insert into public.codex_admin_attempts (user_id, failed_count, locked_until)
    values ((select auth.uid()), 1, null)
    on conflict (user_id) do update
    set failed_count = public.codex_admin_attempts.failed_count + 1,
        locked_until = case
          when public.codex_admin_attempts.failed_count + 1 >= 5 then now() + interval '15 minutes'
          else public.codex_admin_attempts.locked_until
        end
    returning failed_count, locked_until into v_failed, v_locked_until;

    return jsonb_build_object(
      'ok', false,
      'error', 'WRONG_PASSWORD',
      'failed_count', v_failed,
      'locked_until', v_locked_until
    );
  end if;

  v_expires := now() + interval '12 hours';

  insert into public.codex_admin_sessions (user_id, expires_at)
  values ((select auth.uid()), v_expires)
  on conflict (user_id) do update set expires_at = excluded.expires_at, created_at = now();

  insert into public.codex_admin_attempts (user_id, failed_count, locked_until)
  values ((select auth.uid()), 0, null)
  on conflict (user_id) do update set failed_count = 0, locked_until = null;

  return jsonb_build_object('ok', true, 'expires_at', v_expires);
end;
$$;

create or replace function public.lock_codex_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.codex_admin_sessions where user_id = (select auth.uid());
end;
$$;

create or replace function public.change_codex_admin_password(p_old text, p_new text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
begin
  if not public.is_codex_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select codex_admin_password_hash into v_hash from public.platform_settings where id = true;

  if crypt(p_old, v_hash) <> v_hash then
    raise exception 'WRONG_PASSWORD';
  end if;

  if char_length(p_new) < 8 then
    raise exception 'PASSWORD_TOO_SHORT';
  end if;

  update public.platform_settings
  set codex_admin_password_hash = crypt(p_new, gen_salt('bf')), updated_at = now()
  where id = true;
end;
$$;

create or replace function public.get_codex_admin_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expires timestamptz;
begin
  select expires_at into v_expires
  from public.codex_admin_sessions
  where user_id = (select auth.uid()) and expires_at > now();

  return jsonb_build_object('is_admin', v_expires is not null, 'expires_at', v_expires);
end;
$$;

grant execute on function public.join_chronicle(text) to authenticated;
grant execute on function public.claim_gm(uuid, text) to authenticated;
grant execute on function public.leave_chronicle(uuid) to authenticated;
grant execute on function public.get_chronicle_settings(uuid) to authenticated;
grant execute on function public.regenerate_join_code(uuid) to authenticated;
grant execute on function public.apply_resource_delta(uuid, text, int) to authenticated;
grant execute on function public.assign_character(uuid, uuid) to authenticated;
grant execute on function public.make_character_npc(uuid) to authenticated;
grant execute on function public.return_character_to_player(uuid, uuid) to authenticated;
grant execute on function public.create_archive_copy_from_character(uuid) to authenticated;
grant execute on function public.update_archive_from_character(uuid) to authenticated;
grant execute on function public.get_character_bundle(uuid) to authenticated;
grant execute on function public.duplicate_archive_entry(archive_type, uuid) to authenticated;
grant execute on function public.import_archive_entry(archive_type, jsonb) to authenticated;
grant execute on function public.unlock_codex_admin(text) to authenticated;
grant execute on function public.lock_codex_admin() to authenticated;
grant execute on function public.change_codex_admin_password(text, text) to authenticated;
grant execute on function public.get_codex_admin_status() to authenticated;
