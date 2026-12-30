alter table school_admin.memberships
  add column display_name text,
  add column can_manage_intake_fields boolean not null default false,
  add unique (school_id, campus_id, id);

alter table school_admin.applications
  add column field_values jsonb not null default '{}' check (jsonb_typeof(field_values) = 'object'),
  add foreign key (school_id, campus_id, owner_id) references school_admin.memberships(school_id, campus_id, id);
grant update (field_values, owner_id) on school_admin.applications to school_admin_runtime;
grant insert (field_values) on school_admin.applications to school_admin_runtime;

alter table school_admin.schools
  add column intake_fields jsonb not null default '[]' check (jsonb_typeof(intake_fields) = 'array');
alter table school_admin.schools enable row level security;
create policy admissions_school_read on school_admin.schools for select to school_admin_runtime
  using (id = nullif(current_setting('school_admin.school_id', true), '')::uuid);
grant select (id, name, intake_fields) on school_admin.schools to school_admin_runtime;

create function school_admin.admissions_staff()
returns table (id uuid, label text, can_manage_intake_fields boolean)
language sql security definer stable set search_path = ''
as $$
  select m.id, coalesce(nullif(m.display_name, ''), initcap(m.role) || ' ' || left(m.id::text, 8)), m.can_manage_intake_fields
  from school_admin.memberships m
  where m.active and m.school_id = nullif(current_setting('school_admin.school_id', true), '')::uuid
    and m.campus_id = nullif(current_setting('school_admin.campus_id', true), '')::uuid;
$$;

create function school_admin.set_intake_fields(p_fields jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update school_admin.schools s set intake_fields = p_fields
  where s.id = nullif(current_setting('school_admin.school_id', true), '')::uuid
    and exists (
      select 1 from school_admin.memberships m
      where m.school_id = s.id and m.active and m.can_manage_intake_fields
        and m.campus_id = nullif(current_setting('school_admin.campus_id', true), '')::uuid
        and m.id = nullif(current_setting('school_admin.member_id', true), '')::uuid
    );
  return found;
end
$$;

revoke all on function school_admin.admissions_staff(), school_admin.set_intake_fields(jsonb) from public;
grant execute on function school_admin.admissions_staff(), school_admin.set_intake_fields(jsonb) to school_admin_runtime;

alter table school_admin.enrollments add unique (school_id, campus_id, student_id, id);

create table school_admin.withdrawal_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  student_id uuid not null unique,
  enrollment_id uuid not null,
  class_name text not null,
  effective_date date not null,
  reason text not null check (char_length(reason) between 1 and 500),
  foreign key (school_id, student_id) references school_admin.students(school_id, id),
  foreign key (school_id, campus_id, student_id, enrollment_id)
    references school_admin.enrollments(school_id, campus_id, student_id, id),
  foreign key (school_id, campus_id) references school_admin.campuses(school_id, id)
);
alter table school_admin.withdrawal_events enable row level security;
alter table school_admin.withdrawal_events force row level security;
create policy admissions_campus_scope on school_admin.withdrawal_events to school_admin_runtime
  using (school_id = nullif(current_setting('school_admin.school_id', true), '')::uuid
    and campus_id = nullif(current_setting('school_admin.campus_id', true), '')::uuid);
grant select, insert on school_admin.withdrawal_events to school_admin_runtime;
