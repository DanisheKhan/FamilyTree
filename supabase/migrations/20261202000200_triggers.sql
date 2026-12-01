-- Khan Family Tree: Triggers & integrity rules

create schema if not exists private;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_persons_updated_at
  before update on public.persons
  for each row execute function private.set_updated_at();

create trigger trg_unions_updated_at
  before update on public.unions
  for each row execute function private.set_updated_at();

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row execute function private.set_updated_at();

-- Auto-create profile row with 'viewer' role on auth.users insert
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    'viewer'
  )
  on conflict (user_id) do update
  set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.handle_user_email_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = new.email
  where user_id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function private.handle_user_email_sync();

-- Max 2 biological/adopted parents per child (serialized per child row)
create or replace function private.enforce_parent_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_count integer;
begin
  if new.kind not in ('biological', 'adopted') then
    return new;
  end if;

  perform 1 from public.persons where id = new.child_id for update;

  select count(*) into existing_count
  from public.parent_child
  where child_id = new.child_id
    and kind in ('biological', 'adopted')
    and not (tg_op = 'UPDATE' and child_id = old.child_id and parent_id = old.parent_id);

  if existing_count >= 2 then
    raise exception 'A child can have at most 2 biological or adopted parents'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger trg_parent_child_limit
  before insert or update on public.parent_child
  for each row execute function private.enforce_parent_limit();

-- Prevent ancestor cycles on parent_child
create or replace function private.prevent_parent_child_cycle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_cycle boolean;
begin
  if new.child_id = new.parent_id then
    raise exception 'A person cannot be their own parent'
      using errcode = '23514';
  end if;

  with recursive ancestors as (
    select new.parent_id as ancestor_id
    union
    select pc.parent_id
    from public.parent_child pc
    join ancestors a on pc.child_id = a.ancestor_id
    where not (tg_op = 'UPDATE' and pc.child_id = old.child_id and pc.parent_id = old.parent_id)
  )
  select exists (
    select 1 from ancestors where ancestor_id = new.child_id
  ) into has_cycle;

  if has_cycle then
    raise exception 'Cycle detected: a person cannot become their own ancestor'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger trg_parent_child_cycle
  before insert or update on public.parent_child
  for each row execute function private.prevent_parent_child_cycle();

-- Prevent demoting the last admin via client API updates
create or replace function private.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  other_admin_exists boolean;
begin
  if current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin') then
    return new;
  end if;

  if old.role = 'admin' and new.role <> 'admin' then
    select exists (
      select 1
      from public.profiles
      where role = 'admin'
        and user_id <> old.user_id
    ) into other_admin_exists;

    if not other_admin_exists then
      raise exception 'Cannot remove the last admin role'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_profiles_protect_last_admin
  before update on public.profiles
  for each row execute function private.protect_last_admin();
