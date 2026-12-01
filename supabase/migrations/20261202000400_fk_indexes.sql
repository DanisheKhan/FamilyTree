-- Covering indexes for foreign keys
create index if not exists persons_created_by_idx on public.persons (created_by);
create index if not exists app_settings_default_root_idx on public.app_settings (default_root_person_id);
