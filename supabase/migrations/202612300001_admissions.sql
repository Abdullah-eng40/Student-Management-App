create schema school_admin;
revoke all on schema school_admin from public;

create role school_admin_runtime nologin nosuperuser nobypassrls;
grant usage on schema school_admin to school_admin_runtime;

create table school_admin.schools (
  id uuid primary key,
  name text not null
);

create table school_admin.campuses (
  id uuid primary key,
  school_id uuid not null references school_admin.schools,
  name text not null,
  active boolean not null default true,
  unique (school_id, id)
);

create table school_admin.memberships (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null,
  school_id uuid not null,
  campus_id uuid not null,
  role text not null check (role in ('approver', 'registrar')),
  active boolean not null default true,
  foreign key (school_id, campus_id) references school_admin.campuses(school_id, id),
  unique (auth_user_id, school_id, campus_id)
);

create table school_admin.app_sessions (
  token_hash text primary key,
  membership_id uuid not null references school_admin.memberships,
  expires_at timestamptz not null,
  revoked boolean not null default false
);

create function school_admin.session_actor(p_token_hash text)
returns table (member_id uuid, school_id uuid, campus_id uuid, can_approve boolean)
language sql security definer stable set search_path = ''
as $$
  select m.id, m.school_id, m.campus_id, m.role = 'approver'
  from school_admin.app_sessions s
  join school_admin.memberships m on m.id = s.membership_id and m.active
  join school_admin.campuses c on c.id = m.campus_id and c.school_id = m.school_id and c.active
  where s.token_hash = p_token_hash and not s.revoked and s.expires_at > now();
$$;

create function school_admin.start_session(p_auth_user_id uuid, p_token_hash text, p_hours integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare active_membership uuid;
begin
  select m.id into active_membership
  from school_admin.memberships m
  join school_admin.campuses c on c.id = m.campus_id and c.school_id = m.school_id and c.active
  where m.active and m.auth_user_id = p_auth_user_id
  and not exists (
    select 1 from school_admin.memberships alternate
    join school_admin.campuses alternate_campus on alternate_campus.id = alternate.campus_id and alternate_campus.active
    where alternate.active and alternate.auth_user_id = m.auth_user_id and alternate.id <> m.id
  );
  if active_membership is null or p_hours not between 1 and 24 then return false; end if;
  insert into school_admin.app_sessions (token_hash, membership_id, expires_at)
    values (p_token_hash, active_membership, now() + make_interval(hours => p_hours));
  return true;
end
$$;

revoke all on function school_admin.session_actor(text), school_admin.start_session(uuid, text, integer) from public;
grant execute on function school_admin.session_actor(text), school_admin.start_session(uuid, text, integer) to school_admin_runtime;

create table school_admin.academic_years (
  id uuid primary key,
  school_id uuid not null,
  campus_id uuid not null,
  name text not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  foreign key (school_id, campus_id) references school_admin.campuses(school_id, id),
  unique (school_id, campus_id, id)
);

create table school_admin.classes (
  id uuid primary key,
  school_id uuid not null,
  campus_id uuid not null,
  year_id uuid not null,
  name text not null,
  foreign key (school_id, campus_id, year_id) references school_admin.academic_years(school_id, campus_id, id),
  unique (school_id, campus_id, year_id, id),
  unique (school_id, campus_id, id)
);

create table school_admin.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  admission_no text not null,
  name text not null,
  status text not null default 'active' check (status in ('active', 'graduated', 'withdrawn', 'archived')),
  foreign key (school_id, campus_id) references school_admin.campuses(school_id, id),
  unique (school_id, id),
  unique (school_id, admission_no)
);

create table school_admin.enrollments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  student_id uuid not null,
  year_id uuid not null,
  class_id uuid not null,
  effective_from date not null,
  effective_to date check (effective_to >= effective_from),
  foreign key (school_id, student_id) references school_admin.students(school_id, id),
  foreign key (school_id, campus_id, year_id, class_id) references school_admin.classes(school_id, campus_id, year_id, id)
);
create unique index enrollment_one_open_per_year on school_admin.enrollments(school_id, student_id, year_id)
  where effective_to is null;
create index enrollment_campus_year on school_admin.enrollments(school_id, campus_id, year_id);
create index enrollment_student_history on school_admin.enrollments(school_id, campus_id, student_id, effective_from);

create table school_admin.applications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  name text not null,
  status text not null check (status in ('enquiry', 'application', 'documents_requested', 'documents_received',
    'review', 'accepted', 'rejected', 'withdrawn', 'admitted')),
  year_id uuid not null,
  class_id uuid not null,
  consumed_student_id uuid unique,
  foreign key (school_id, consumed_student_id) references school_admin.students(school_id, id),
  foreign key (school_id, campus_id, year_id, class_id) references school_admin.classes(school_id, campus_id, year_id, id),
  check ((status = 'admitted') = (consumed_student_id is not null))
);
create index application_campus on school_admin.applications(school_id, campus_id, id);

create table school_admin.promotion_jobs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  source_year_id uuid not null,
  target_year_id uuid not null,
  rows jsonb not null,
  approved_at timestamptz,
  foreign key (school_id, campus_id, source_year_id) references school_admin.academic_years(school_id, campus_id, id),
  foreign key (school_id, campus_id, target_year_id) references school_admin.academic_years(school_id, campus_id, id)
);

create table school_admin.transfer_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  student_id uuid not null,
  from_class_id uuid not null,
  to_class_id uuid not null,
  effective_date date not null,
  recorded_at timestamptz not null default now(),
  foreign key (school_id, student_id) references school_admin.students(school_id, id),
  foreign key (school_id, campus_id, from_class_id) references school_admin.classes(school_id, campus_id, id),
  foreign key (school_id, campus_id, to_class_id) references school_admin.classes(school_id, campus_id, id)
);

create table school_admin.operation_receipts (
  school_id uuid not null,
  campus_id uuid not null,
  member_id uuid not null references school_admin.memberships,
  operation text not null,
  idempotency_key uuid not null,
  fingerprint text not null,
  outcome jsonb,
  primary key (member_id, operation, idempotency_key),
  foreign key (school_id, campus_id) references school_admin.campuses(school_id, id)
);

create table school_admin.audit_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  member_id uuid not null references school_admin.memberships,
  operation text not null,
  resource_id uuid not null,
  request_id uuid not null,
  metadata jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (school_id, campus_id) references school_admin.campuses(school_id, id)
);

do $$
declare relation text;
begin
  foreach relation in array array['academic_years','classes','students','enrollments','applications',
    'promotion_jobs','transfer_events','operation_receipts','audit_events']
  loop
    execute format('alter table school_admin.%I enable row level security', relation);
    execute format('alter table school_admin.%I force row level security', relation);
    execute format($policy$create policy campus_scope on school_admin.%I to school_admin_runtime
      using (school_id = nullif(current_setting('school_admin.school_id', true), '')::uuid
        and campus_id = nullif(current_setting('school_admin.campus_id', true), '')::uuid)$policy$, relation);
  end loop;
end $$;

grant select on school_admin.academic_years, school_admin.classes, school_admin.transfer_events to school_admin_runtime;
grant select, update (status, consumed_student_id) on school_admin.applications to school_admin_runtime;
grant select, insert, update (status) on school_admin.students to school_admin_runtime;
grant select, insert, update (effective_to) on school_admin.enrollments to school_admin_runtime;
grant select, insert, update (approved_at) on school_admin.promotion_jobs to school_admin_runtime;
grant select, insert, update (outcome) on school_admin.operation_receipts to school_admin_runtime;
grant insert on school_admin.audit_events to school_admin_runtime;
