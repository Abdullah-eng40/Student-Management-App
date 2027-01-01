-- Private trusted-device grants and commit-ordered notice change journal.
create table school_admin.sync_devices (
  id uuid primary key,
  school_id uuid not null,
  campus_id uuid not null,
  member_id uuid not null,
  role text not null,
  issued_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  foreign key (school_id,campus_id,member_id) references school_admin.memberships(school_id,campus_id,id),
  check (expires_at > issued_at and expires_at <= issued_at + interval '24 hours')
);
alter table school_admin.sync_devices enable row level security;
alter table school_admin.sync_devices force row level security;
create policy sync_device_scope on school_admin.sync_devices to school_admin_runtime using (
  school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid and
  campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid and
  member_id = nullif(current_setting('school_admin.member_id',true),'')::uuid
);
grant select, insert (id,school_id,campus_id,member_id,role,issued_at,expires_at), update (revoked_at,issued_at,expires_at)
  on school_admin.sync_devices to school_admin_runtime;

create table school_admin.school_change_counters (
  school_id uuid primary key references school_admin.schools(id),
  cursor bigint not null check (cursor >= 0),
  retained_through bigint not null default 0 check (retained_through >= 0 and retained_through <= cursor)
);
alter table school_admin.school_change_counters enable row level security;
alter table school_admin.school_change_counters force row level security;
create policy change_counter_read on school_admin.school_change_counters for select to school_admin_runtime
  using (school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid);
grant select on school_admin.school_change_counters to school_admin_runtime;

create table school_admin.sync_changes (
  school_id uuid not null,
  cursor bigint not null,
  campus_id uuid not null,
  school_wide boolean not null,
  entity text not null check (entity = 'notice'),
  entity_id uuid not null,
  version int not null check (version > 0),
  changed_at timestamptz not null default clock_timestamp(),
  primary key (school_id,cursor),
  foreign key (school_id,campus_id) references school_admin.campuses(school_id,id)
);
alter table school_admin.sync_changes enable row level security;
alter table school_admin.sync_changes force row level security;
create policy sync_change_scope on school_admin.sync_changes for select to school_admin_runtime using (
  school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid and
  (school_wide or campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid)
);
grant select on school_admin.sync_changes to school_admin_runtime;

-- The counter row is locked until commit, which prevents unseen earlier commits
-- behind a returned cursor. The journal carries identifiers, not historical body text.
create function school_admin.record_notice_sync_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare next_cursor bigint;
begin
  if new.status <> 'published' and old.status <> 'published' then return new; end if;
  if new.version = old.version then return new; end if;
  insert into school_admin.school_change_counters(school_id,cursor)
    values(new.school_id,1) on conflict(school_id) do update
    set cursor=school_admin.school_change_counters.cursor+1 returning cursor into next_cursor;
  insert into school_admin.sync_changes(school_id,cursor,campus_id,school_wide,entity,entity_id,version)
    values(new.school_id,next_cursor,new.campus_id,new.audience='school','notice',new.id,new.version);
  return new;
end $$;
revoke all on function school_admin.record_notice_sync_change() from public;
create trigger notice_sync_change after update on school_admin.announcements
  for each row execute function school_admin.record_notice_sync_change();

-- Seed currently visible records when upgrading an existing development schema.
do $$
declare notice record; next_cursor bigint;
begin
  for notice in select id,school_id,campus_id,audience,version from school_admin.announcements
    where status='published' and expires_at>now() order by school_id,id
  loop
    insert into school_admin.school_change_counters(school_id,cursor)
      values(notice.school_id,1) on conflict(school_id) do update
      set cursor=school_admin.school_change_counters.cursor+1 returning cursor into next_cursor;
    insert into school_admin.sync_changes(school_id,cursor,campus_id,school_wide,entity,entity_id,version)
      values(notice.school_id,next_cursor,notice.campus_id,notice.audience='school','notice',notice.id,notice.version);
  end loop;
end $$;
revoke all on school_admin.sync_devices,school_admin.school_change_counters,school_admin.sync_changes from public;
