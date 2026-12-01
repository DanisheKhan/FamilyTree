-- Khan Family Tree: RLS policies, helper function & least-privilege grants
-- Access model:
--   - Public (anon) & viewer: read-only access to tree data (persons, unions, parent_child, app_settings)
--   - Editor: create & update tree data
--   - Admin: full control including delete, role management, default root config, and export
--   - profiles table is strictly private (never readable by anon)

create or replace function private.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.profiles
  where user_id = (select auth.uid());
$$;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon;
grant execute on function private.my_role() to authenticated;

-- Reset defaults and apply explicit least-privilege grants
revoke all on public.persons, public.unions, public.parent_child, public.profiles, public.app_settings
  from public, anon, authenticated;

-- Public read-only access on safe columns (excludes created_by auth UUID from anon)
grant select (
  id, first_name, last_name, nickname, gender,
  birth_date, birth_precision, death_date, is_living,
  birth_place, current_city, occupation, photo_path, notes,
  created_at, updated_at
) on public.persons to anon;

grant select on public.unions, public.parent_child, public.app_settings to anon;

-- Authenticated privileges (controlled via RLS)
grant select, insert, update, delete
  on public.persons, public.unions, public.parent_child, public.app_settings
  to authenticated;

grant select, update (role, person_id, display_name)
  on public.profiles
  to authenticated;

grant all
  on public.persons, public.unions, public.parent_child, public.profiles, public.app_settings
  to service_role;

-- Enable RLS on all tables
alter table public.persons enable row level security;
alter table public.unions enable row level security;
alter table public.parent_child enable row level security;
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;

-- persons policies
create policy persons_select_public
  on public.persons for select
  to anon, authenticated
  using (true);

create policy persons_insert_editor_admin
  on public.persons for insert
  to authenticated
  with check ((select private.my_role()) in ('editor', 'admin'));

create policy persons_update_editor_admin
  on public.persons for update
  to authenticated
  using ((select private.my_role()) in ('editor', 'admin'))
  with check ((select private.my_role()) in ('editor', 'admin'));

create policy persons_delete_admin
  on public.persons for delete
  to authenticated
  using ((select private.my_role()) = 'admin');

-- unions policies
create policy unions_select_public
  on public.unions for select
  to anon, authenticated
  using (true);

create policy unions_insert_editor_admin
  on public.unions for insert
  to authenticated
  with check ((select private.my_role()) in ('editor', 'admin'));

create policy unions_update_editor_admin
  on public.unions for update
  to authenticated
  using ((select private.my_role()) in ('editor', 'admin'))
  with check ((select private.my_role()) in ('editor', 'admin'));

create policy unions_delete_admin
  on public.unions for delete
  to authenticated
  using ((select private.my_role()) = 'admin');

-- parent_child policies
create policy parent_child_select_public
  on public.parent_child for select
  to anon, authenticated
  using (true);

create policy parent_child_insert_editor_admin
  on public.parent_child for insert
  to authenticated
  with check ((select private.my_role()) in ('editor', 'admin'));

create policy parent_child_update_editor_admin
  on public.parent_child for update
  to authenticated
  using ((select private.my_role()) in ('editor', 'admin'))
  with check ((select private.my_role()) in ('editor', 'admin'));

create policy parent_child_delete_admin
  on public.parent_child for delete
  to authenticated
  using ((select private.my_role()) = 'admin');

-- app_settings policies
create policy app_settings_select_public
  on public.app_settings for select
  to anon, authenticated
  using (true);

create policy app_settings_insert_admin
  on public.app_settings for insert
  to authenticated
  with check ((select private.my_role()) = 'admin');

create policy app_settings_update_admin
  on public.app_settings for update
  to authenticated
  using ((select private.my_role()) = 'admin')
  with check ((select private.my_role()) = 'admin');

create policy app_settings_delete_admin
  on public.app_settings for delete
  to authenticated
  using ((select private.my_role()) = 'admin');

-- profiles policies (strictly authenticated: own row or admin)
create policy profiles_select_own_or_admin
  on public.profiles for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.my_role()) = 'admin'
  );

create policy profiles_update_admin
  on public.profiles for update
  to authenticated
  using ((select private.my_role()) = 'admin')
  with check ((select private.my_role()) = 'admin');
