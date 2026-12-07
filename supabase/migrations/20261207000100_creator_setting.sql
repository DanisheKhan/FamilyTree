-- Add website creator / developer highlight setting to app_settings
alter table public.app_settings
  add column if not exists creator_person_id uuid references public.persons(id) on delete set null;

create index if not exists app_settings_creator_person_idx
  on public.app_settings (creator_person_id);
