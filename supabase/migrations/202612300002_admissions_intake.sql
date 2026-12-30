alter table school_admin.applications
  add column source text check (char_length(source) <= 120),
  add column owner_id uuid references school_admin.memberships,
  add unique (school_id, campus_id, id);

create table school_admin.application_history (
  sequence bigint generated always as identity primary key,
  school_id uuid not null,
  campus_id uuid not null,
  application_id uuid not null,
  member_id uuid references school_admin.memberships,
  previous_status text,
  status text not null,
  recorded_at timestamptz not null default now(),
  foreign key (school_id, campus_id, application_id)
    references school_admin.applications(school_id, campus_id, id)
);

create index application_history_scope on school_admin.application_history
  (school_id, campus_id, application_id, sequence);

insert into school_admin.application_history (school_id, campus_id, application_id, status)
  select school_id, campus_id, id, status from school_admin.applications;

alter table school_admin.application_history enable row level security;
alter table school_admin.application_history force row level security;
create policy campus_scope on school_admin.application_history to school_admin_runtime
  using (school_id = nullif(current_setting('school_admin.school_id', true), '')::uuid
    and campus_id = nullif(current_setting('school_admin.campus_id', true), '')::uuid);

grant insert (school_id, campus_id, name, status, year_id, class_id, source, owner_id)
  on school_admin.applications to school_admin_runtime;
grant select, insert (school_id, campus_id, application_id, member_id, previous_status, status)
  on school_admin.application_history to school_admin_runtime;
