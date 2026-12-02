-- Khan Family Tree: Date precision for deaths & unions, independent bio/adopted parent limits

alter table public.persons
  add column if not exists death_precision text not null default 'day'
  check (death_precision in ('day', 'month', 'year'));

-- Ensure anon column-level select includes death_precision
grant select (death_precision) on public.persons to anon;

alter table public.unions
  add column if not exists start_precision text not null default 'day'
  check (start_precision in ('day', 'month', 'year'));

alter table public.unions
  add column if not exists end_precision text not null default 'day'
  check (end_precision in ('day', 'month', 'year'));

-- Normalize any inconsistent married union that already has an end_date before adding constraint
update public.unions
set status = 'separated'
where status = 'married'
  and end_date is not null;

alter table public.unions
  drop constraint if exists unions_married_no_end_date_chk;

alter table public.unions
  add constraint unions_married_no_end_date_chk
  check (status <> 'married' or end_date is null);

-- Cap biological parents at 2 and adopted parents at 2 independently per child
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
    and kind = new.kind
    and not (tg_op = 'UPDATE' and child_id = old.child_id and parent_id = old.parent_id);

  if existing_count >= 2 then
    raise exception 'A child can have at most 2 % parents', new.kind
      using errcode = '23514';
  end if;

  return new;
end;
$$;
