-- Add catalog metadata to the same years/classes already used by Admissions.
create function school_admin.normalized_catalog_name(label text)
returns text language sql immutable strict security invoker set search_path = ''
as $$ select lower(btrim(regexp_replace(label, '[[:space:]]+', ' ', 'g'))) $$;
revoke all on function school_admin.normalized_catalog_name(text) from public;
grant execute on function school_admin.normalized_catalog_name(text) to school_admin_runtime;

alter table school_admin.academic_years
  add column version integer not null default 1 check (version > 0),
  add column archived_at timestamptz;
alter table school_admin.classes
  add column version integer not null default 1 check (version > 0),
  add column archived_at timestamptz;

-- Fail a migration with ambiguous legacy duplicate names instead of dropping history.
create unique index academic_year_name_scoped on school_admin.academic_years
  (school_id,campus_id,school_admin.normalized_catalog_name(name));
create unique index class_name_scoped on school_admin.classes
  (school_id,campus_id,year_id,school_admin.normalized_catalog_name(name));
alter table school_admin.academic_years add check (length(school_admin.normalized_catalog_name(name)) between 1 and 120);
alter table school_admin.classes add check (length(school_admin.normalized_catalog_name(name)) between 1 and 120);

create table school_admin.academic_terms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null, campus_id uuid not null, year_id uuid not null,
  name text not null check (length(school_admin.normalized_catalog_name(name)) between 1 and 120),
  starts_on date not null, ends_on date not null check (ends_on >= starts_on),
  version integer not null default 1 check (version > 0), archived_at timestamptz,
  foreign key (school_id,campus_id,year_id) references school_admin.academic_years(school_id,campus_id,id),
  unique (school_id,campus_id,year_id,id)
);
create unique index academic_term_name_scoped on school_admin.academic_terms
  (school_id,campus_id,year_id,school_admin.normalized_catalog_name(name));

create table school_admin.sections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null, campus_id uuid not null, class_id uuid not null,
  name text not null check (length(school_admin.normalized_catalog_name(name)) between 1 and 120),
  version integer not null default 1 check (version > 0), archived_at timestamptz,
  foreign key (school_id,campus_id,class_id) references school_admin.classes(school_id,campus_id,id),
  unique (school_id,campus_id,class_id,id)
);
create unique index section_name_scoped on school_admin.sections
  (school_id,campus_id,class_id,school_admin.normalized_catalog_name(name));

create table school_admin.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null, campus_id uuid not null,
  name text not null check (length(school_admin.normalized_catalog_name(name)) between 1 and 120),
  version integer not null default 1 check (version > 0), archived_at timestamptz,
  foreign key (school_id,campus_id) references school_admin.campuses(school_id,id),
  unique (school_id,campus_id,id)
);
create unique index subject_name_scoped on school_admin.subjects
  (school_id,campus_id,school_admin.normalized_catalog_name(name));

create table school_admin.calendar_days (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null, campus_id uuid not null,
  day date not null, name text not null check (length(school_admin.normalized_catalog_name(name)) between 1 and 120),
  is_working boolean not null,
  version integer not null default 1 check (version > 0), archived_at timestamptz,
  foreign key (school_id,campus_id) references school_admin.campuses(school_id,id),
  check (version > 0)
);
create unique index calendar_active_day on school_admin.calendar_days(school_id,campus_id,day) where archived_at is null;

create table school_admin.staff (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null, campus_id uuid not null,
  employee_no text not null check (length(school_admin.normalized_catalog_name(employee_no)) between 1 and 64),
  name text not null check (length(school_admin.normalized_catalog_name(name)) between 1 and 120),
  active boolean not null default true,
  availability jsonb not null default '[]'::jsonb
    check (jsonb_typeof(availability) = 'array' and jsonb_array_length(availability) <= 42),
  version integer not null default 1 check (version > 0), archived_at timestamptz,
  foreign key (school_id,campus_id) references school_admin.campuses(school_id,id),
  unique (school_id,campus_id,id)
);
create unique index employee_number_school on school_admin.staff(school_id,school_admin.normalized_catalog_name(employee_no));

create table school_admin.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null, campus_id uuid not null,
  class_id uuid not null, section_id uuid, subject_id uuid, staff_id uuid not null,
  starts_on date not null, ends_on date check (ends_on >= starts_on),
  is_primary boolean not null default false,
  version integer not null default 1 check (version > 0), archived_at timestamptz,
  foreign key (school_id,campus_id,class_id) references school_admin.classes(school_id,campus_id,id),
  foreign key (school_id,campus_id,class_id,section_id) references school_admin.sections(school_id,campus_id,class_id,id),
  foreign key (school_id,campus_id,staff_id) references school_admin.staff(school_id,campus_id,id),
  foreign key (school_id,campus_id,subject_id) references school_admin.subjects(school_id,campus_id,id)
);
create index assignment_class_scope on school_admin.staff_assignments(school_id,campus_id,class_id,starts_on);
create index assignment_staff_scope on school_admin.staff_assignments(school_id,campus_id,staff_id,starts_on);
create index enrollment_class_scope on school_admin.enrollments(school_id,campus_id,class_id,effective_from);

-- Student Records can adopt sections without migrating or reassigning legacy enrollments.
alter table school_admin.enrollments add column section_id uuid,
  add foreign key (school_id,campus_id,class_id,section_id) references school_admin.sections(school_id,campus_id,class_id,id);

create table school_admin.catalog_settings (
  school_id uuid primary key references school_admin.schools(id),
  class_label text not null default 'class' check (class_label in ('class','batch')),
  working_weekdays smallint[] check (cardinality(working_weekdays) <= 7 and working_weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),
  version integer not null default 1 check (version > 0)
);

-- Runtime context is established from the locked session, never body parameters.
create function school_admin.catalog_role()
returns text language sql stable security definer set search_path = ''
as $$
  select m.role from school_admin.memberships m
  where m.id = nullif(current_setting('school_admin.member_id',true),'')::uuid
    and m.school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid
    and m.campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid
    and m.active and m.status='active';
$$;
revoke all on function school_admin.catalog_role() from public;
grant execute on function school_admin.catalog_role() to school_admin_runtime;

do $$
declare relation text;
begin
  foreach relation in array array['academic_terms','sections','subjects','calendar_days','staff','staff_assignments']
  loop
    execute format('alter table school_admin.%I enable row level security',relation);
    execute format('alter table school_admin.%I force row level security',relation);
    execute format($policy$create policy catalog_scope on school_admin.%I to school_admin_runtime
      using (school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid
        and campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid
        and (select school_admin.catalog_role()) in ('owner','approver','registrar','academic_coordinator'))$policy$,relation);
    execute format('revoke all on school_admin.%I from public',relation);
    execute format('grant select, insert on school_admin.%I to school_admin_runtime',relation);
  end loop;
  foreach relation in array array['academic_years','classes']
  loop
    execute format($policy$create policy catalog_insert on school_admin.%I as restrictive for insert to school_admin_runtime
      with check ((select school_admin.catalog_role()) in ('owner','approver','registrar','academic_coordinator'))$policy$,relation);
    execute format($policy$create policy catalog_update on school_admin.%I as restrictive for update to school_admin_runtime
      using ((select school_admin.catalog_role()) in ('owner','approver','registrar','academic_coordinator'))$policy$,relation);
  end loop;
end $$;

alter table school_admin.catalog_settings enable row level security;
alter table school_admin.catalog_settings force row level security;
create policy catalog_settings_read on school_admin.catalog_settings for select to school_admin_runtime
using (school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid
  and (select school_admin.catalog_role()) in ('owner','approver','registrar','academic_coordinator'));
revoke all on school_admin.catalog_settings from public;
grant select on school_admin.catalog_settings to school_admin_runtime;

grant insert (id,school_id,campus_id,name,starts_on,ends_on),
  update (name,starts_on,ends_on,version,archived_at) on school_admin.academic_years to school_admin_runtime;
grant insert (id,school_id,campus_id,year_id,name),
  update (name,version,archived_at) on school_admin.classes to school_admin_runtime;
grant update (name,starts_on,ends_on,version,archived_at) on school_admin.academic_terms to school_admin_runtime;
grant update (name,version,archived_at) on school_admin.sections,school_admin.subjects to school_admin_runtime;
grant update (name,is_working,version,archived_at) on school_admin.calendar_days to school_admin_runtime;
grant update (name,active,availability,version,archived_at) on school_admin.staff to school_admin_runtime;
grant update (ends_on,is_primary,version,archived_at) on school_admin.staff_assignments to school_admin_runtime;

-- A staff ID is directory data, not an invitation or a management account.
create policy staff_create_roles on school_admin.staff as restrictive for insert to school_admin_runtime
with check ((select school_admin.catalog_role()) in ('owner','approver','registrar'));
create policy staff_update_roles on school_admin.staff as restrictive for update to school_admin_runtime
using ((select school_admin.catalog_role()) in ('owner','approver','registrar'));

create function school_admin.configure_catalog(p_hash text,p_version integer,p_label text,p_days smallint[],p_timezone text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare actor record;
declare written integer;
begin
  select * into actor from school_admin.session_actor(p_hash);
  if not found or actor.role <> 'owner' or p_label not in ('class','batch')
    or not exists (select from pg_catalog.pg_timezone_names where name=p_timezone) then return false; end if;
  if p_version = 0 then
    insert into school_admin.catalog_settings(school_id,class_label,working_weekdays)
      values (actor.school_id,p_label,p_days) on conflict do nothing;
  else
    update school_admin.catalog_settings set class_label=p_label,working_weekdays=p_days,version=version+1
      where school_id=actor.school_id and version=p_version;
  end if;
  get diagnostics written = row_count;
  if written <> 1 then return false; end if;
  update school_admin.schools set timezone=p_timezone where id=actor.school_id and timezone is distinct from p_timezone;
  return true;
end;
$$;
revoke all on function school_admin.configure_catalog(text,integer,text,smallint[],text) from public;
grant execute on function school_admin.configure_catalog(text,integer,text,smallint[],text) to school_admin_runtime;
