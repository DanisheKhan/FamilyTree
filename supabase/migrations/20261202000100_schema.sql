-- Khan Family Tree: Core schema & indexes

create table public.persons (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (char_length(btrim(first_name)) > 0),
  last_name text not null default 'Khan' check (char_length(btrim(last_name)) > 0),
  nickname text,
  gender text not null check (gender in ('male', 'female')),
  birth_date date,
  birth_precision text not null default 'day' check (birth_precision in ('day', 'month', 'year')),
  death_date date,
  is_living boolean not null default true,
  birth_place text,
  current_city text,
  occupation text,
  photo_path text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint persons_death_after_birth_chk
    check (death_date is null or birth_date is null or death_date >= birth_date),
  constraint persons_death_implies_not_living_chk
    check (death_date is null or is_living = false)
);

create index persons_name_idx on public.persons (last_name, first_name);

create table public.unions (
  id uuid primary key default gen_random_uuid(),
  partner1_id uuid not null references public.persons(id) on delete restrict,
  partner2_id uuid not null references public.persons(id) on delete restrict,
  status text not null default 'married' check (status in ('married', 'divorced', 'widowed', 'separated')),
  start_date date,
  end_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unions_distinct_partners_chk check (partner1_id <> partner2_id),
  constraint unions_end_after_start_chk
    check (end_date is null or start_date is null or end_date >= start_date)
);

create unique index unions_unique_pair_idx
  on public.unions (least(partner1_id, partner2_id), greatest(partner1_id, partner2_id));
create index unions_partner1_idx on public.unions (partner1_id);
create index unions_partner2_idx on public.unions (partner2_id);

create table public.parent_child (
  child_id uuid not null references public.persons(id) on delete restrict,
  parent_id uuid not null references public.persons(id) on delete restrict,
  kind text not null default 'biological' check (kind in ('biological', 'adopted', 'step', 'foster')),
  created_at timestamptz not null default now(),
  primary key (child_id, parent_id),
  constraint parent_child_not_self_chk check (child_id <> parent_id)
);

create index parent_child_parent_idx on public.parent_child (parent_id);
create index parent_child_child_idx on public.parent_child (child_id);

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'viewer' check (role in ('viewer', 'editor', 'admin')),
  person_id uuid references public.persons(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_person_idx on public.profiles (person_id);

create table public.app_settings (
  id integer primary key default 1 check (id = 1),
  default_root_person_id uuid references public.persons(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id)
values (1)
on conflict (id) do nothing;
