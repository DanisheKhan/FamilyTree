-- Khan Family Tree: Atomic transactional RPCs for person+links creation and duplicate merging

create or replace function public.create_person_with_links(
  p_person jsonb,
  p_parent_links jsonb default '[]'::jsonb,
  p_spouse_links jsonb default '[]'::jsonb
)
returns public.persons
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role text;
  v_person public.persons;
  v_link jsonb;
  v_spouse jsonb;
  v_child_id uuid;
  v_parent_id uuid;
  v_p1 uuid;
  v_p2 uuid;
begin
  v_role := (select private.my_role());
  if v_role not in ('editor', 'admin') then
    raise exception 'Editor or admin permissions required'
      using errcode = '42501';
  end if;

  insert into public.persons (
    first_name,
    last_name,
    nickname,
    gender,
    birth_date,
    birth_precision,
    death_date,
    death_precision,
    is_living,
    birth_place,
    current_city,
    occupation,
    photo_path,
    notes,
    created_by
  )
  values (
    btrim(p_person ->> 'first_name'),
    coalesce(nullif(btrim(p_person ->> 'last_name'), ''), 'Khan'),
    nullif(btrim(p_person ->> 'nickname'), ''),
    p_person ->> 'gender',
    nullif(p_person ->> 'birth_date', '')::date,
    coalesce(nullif(p_person ->> 'birth_precision', ''), 'day'),
    nullif(p_person ->> 'death_date', '')::date,
    coalesce(nullif(p_person ->> 'death_precision', ''), 'day'),
    coalesce((p_person ->> 'is_living')::boolean, true),
    nullif(btrim(p_person ->> 'birth_place'), ''),
    nullif(btrim(p_person ->> 'current_city'), ''),
    nullif(btrim(p_person ->> 'occupation'), ''),
    nullif(btrim(p_person ->> 'photo_path'), ''),
    nullif(btrim(p_person ->> 'notes'), ''),
    (select auth.uid())
  )
  returning * into v_person;

  for v_link in select value from jsonb_array_elements(coalesce(p_parent_links, '[]'::jsonb))
  loop
    v_child_id := coalesce(nullif(v_link ->> 'child_id', '')::uuid, v_person.id);
    v_parent_id := coalesce(nullif(v_link ->> 'parent_id', '')::uuid, v_person.id);

    insert into public.parent_child (child_id, parent_id, kind)
    values (
      v_child_id,
      v_parent_id,
      coalesce(nullif(v_link ->> 'kind', ''), 'biological')
    )
    on conflict (child_id, parent_id) do nothing;
  end loop;

  for v_spouse in select value from jsonb_array_elements(coalesce(p_spouse_links, '[]'::jsonb))
  loop
    v_p1 := coalesce(nullif(v_spouse ->> 'partner1_id', '')::uuid, v_person.id);
    v_p2 := coalesce(nullif(v_spouse ->> 'partner2_id', '')::uuid, v_person.id);

    if v_p1 <> v_p2 then
      insert into public.unions (
        partner1_id,
        partner2_id,
        status,
        start_date,
        start_precision,
        end_date,
        end_precision,
        notes
      )
      values (
        v_p1,
        v_p2,
        coalesce(nullif(v_spouse ->> 'status', ''), 'married'),
        nullif(v_spouse ->> 'start_date', '')::date,
        coalesce(nullif(v_spouse ->> 'start_precision', ''), 'day'),
        nullif(v_spouse ->> 'end_date', '')::date,
        coalesce(nullif(v_spouse ->> 'end_precision', ''), 'day'),
        nullif(btrim(v_spouse ->> 'notes'), '')
      )
      on conflict ((least(partner1_id, partner2_id)), (greatest(partner1_id, partner2_id)))
      do nothing;
    end if;
  end loop;

  return v_person;
end;
$$;

revoke all on function public.create_person_with_links(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.create_person_with_links(jsonb, jsonb, jsonb) to authenticated;

create or replace function public.merge_duplicate_persons(
  p_keep_id uuid,
  p_duplicate_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role text;
  v_link record;
  v_union record;
  v_new_p1 uuid;
  v_new_p2 uuid;
begin
  v_role := (select private.my_role());
  if v_role <> 'admin' then
    raise exception 'Admin permissions required to merge persons'
      using errcode = '42501';
  end if;

  if p_keep_id is null or p_duplicate_id is null or p_keep_id = p_duplicate_id then
    raise exception 'Choose two distinct people to merge'
      using errcode = '22023';
  end if;

  if not exists (select 1 from public.persons where id = p_keep_id)
     or not exists (select 1 from public.persons where id = p_duplicate_id) then
    raise exception 'One or both person records do not exist'
      using errcode = 'P0002';
  end if;

  -- Re-point parent_child where duplicate is child
  for v_link in
    select child_id, parent_id, kind
    from public.parent_child
    where child_id = p_duplicate_id
  loop
    if v_link.parent_id <> p_keep_id then
      insert into public.parent_child (child_id, parent_id, kind)
      values (p_keep_id, v_link.parent_id, v_link.kind)
      on conflict (child_id, parent_id) do nothing;
    end if;
  end loop;
  delete from public.parent_child where child_id = p_duplicate_id;

  -- Re-point parent_child where duplicate is parent
  for v_link in
    select child_id, parent_id, kind
    from public.parent_child
    where parent_id = p_duplicate_id
  loop
    if v_link.child_id <> p_keep_id then
      insert into public.parent_child (child_id, parent_id, kind)
      values (v_link.child_id, p_keep_id, v_link.kind)
      on conflict (child_id, parent_id) do nothing;
    end if;
  end loop;
  delete from public.parent_child where parent_id = p_duplicate_id;

  -- Re-point unions involving duplicate
  for v_union in
    select id, partner1_id, partner2_id, status, start_date, start_precision, end_date, end_precision, notes
    from public.unions
    where partner1_id = p_duplicate_id or partner2_id = p_duplicate_id
  loop
    v_new_p1 := case when v_union.partner1_id = p_duplicate_id then p_keep_id else v_union.partner1_id end;
    v_new_p2 := case when v_union.partner2_id = p_duplicate_id then p_keep_id else v_union.partner2_id end;

    if v_new_p1 <> v_new_p2 and not exists (
      select 1 from public.unions u
      where least(u.partner1_id, u.partner2_id) = least(v_new_p1, v_new_p2)
        and greatest(u.partner1_id, u.partner2_id) = greatest(v_new_p1, v_new_p2)
    ) then
      update public.unions
      set partner1_id = v_new_p1,
          partner2_id = v_new_p2
      where id = v_union.id;
    else
      delete from public.unions where id = v_union.id;
    end if;
  end loop;

  update public.profiles
  set person_id = p_keep_id
  where person_id = p_duplicate_id;

  update public.app_settings
  set default_root_person_id = p_keep_id
  where default_root_person_id = p_duplicate_id;

  delete from public.persons
  where id = p_duplicate_id;

  return p_keep_id;
end;
$$;

revoke all on function public.merge_duplicate_persons(uuid, uuid) from public, anon;
grant execute on function public.merge_duplicate_persons(uuid, uuid) to authenticated;
