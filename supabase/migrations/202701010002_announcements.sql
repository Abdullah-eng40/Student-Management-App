create table school_admin.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  created_by uuid not null,
  title text not null check (char_length(title) between 1 and 150),
  description text not null check (char_length(description) between 1 and 5000),
  audience text not null check (audience in ('school','campus','class')),
  class_id uuid,
  status text not null default 'draft' check (status in ('draft','scheduled','published','withdrawn','expired')),
  expires_at timestamptz not null,
  publish_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0),
  unique (school_id,campus_id,id),
  foreign key (school_id,campus_id) references school_admin.campuses(school_id,id),
  foreign key (school_id,campus_id,created_by) references school_admin.memberships(school_id,campus_id,id),
  foreign key (school_id,campus_id,class_id) references school_admin.classes(school_id,campus_id,id),
  check ((audience = 'class') = (class_id is not null)),
  check (publish_at < expires_at),
  check (status <> 'scheduled' or (publish_at is not null and published_at is null)),
  check (status <> 'published' or (publish_at is not null and published_at is not null))
);
create index announcements_scope on school_admin.announcements (school_id,campus_id,id desc);
create index announcements_schedule on school_admin.announcements (publish_at,id) where status='scheduled';
create index announcements_expiry on school_admin.announcements (expires_at,id) where status in ('scheduled','published');

create table school_admin.notice_publication_events (
  school_id uuid not null,
  campus_id uuid not null,
  notice_id uuid not null,
  recipient_kind text not null check (recipient_kind in ('member','student')),
  recipient_id uuid not null,
  occurred_at timestamptz not null,
  primary key (notice_id,recipient_kind,recipient_id),
  foreign key (school_id,campus_id,notice_id) references school_admin.announcements(school_id,campus_id,id)
);
create index notice_publication_retention on school_admin.notice_publication_events (occurred_at,notice_id);

create table school_admin.notice_lifecycle_log (
  id bigint generated always as identity primary key,
  school_id uuid not null,
  campus_id uuid not null,
  notice_id uuid not null,
  action text not null check (action in ('scheduled','published','withdrawn','expired')),
  occurred_at timestamptz not null default now(),
  foreign key (school_id,campus_id,notice_id) references school_admin.announcements(school_id,campus_id,id)
);
create index notice_log_export on school_admin.notice_lifecycle_log (notice_id,id desc);
create index notice_log_retention on school_admin.notice_lifecycle_log (occurred_at,id);

alter table school_admin.announcements enable row level security;
alter table school_admin.announcements force row level security;
create policy announcements_read on school_admin.announcements for select to school_admin_runtime using (
  school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid and
  (campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid
    or (audience = 'school' and status = 'published' and published_at <= now() and expires_at > now()))
);
create policy announcements_create on school_admin.announcements for insert to school_admin_runtime with check (
  school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid and
  campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid and
  created_by = nullif(current_setting('school_admin.member_id',true),'')::uuid and status = 'draft'
);
create policy announcements_edit on school_admin.announcements for update to school_admin_runtime using (
  school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid and
  campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid
);

alter table school_admin.notice_publication_events enable row level security;
alter table school_admin.notice_publication_events force row level security;
alter table school_admin.notice_lifecycle_log enable row level security;
alter table school_admin.notice_lifecycle_log force row level security;
create policy notice_log_read on school_admin.notice_lifecycle_log for select to school_admin_runtime using (
  school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid and
  campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid
);
create policy notice_event_read on school_admin.notice_publication_events for select to school_admin_runtime using (
  school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid and
  campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid
);

grant select, insert (school_id,campus_id,created_by,title,description,audience,class_id,expires_at),
  update (title,description,audience,class_id,expires_at,status,publish_at,published_at,version)
  on school_admin.announcements to school_admin_runtime;
grant select on school_admin.notice_publication_events,school_admin.notice_lifecycle_log to school_admin_runtime;

-- Publication and its recipient snapshot commit together. No addresses, phones or provider calls.
create function school_admin.capture_notice_lifecycle()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = old.status then return new; end if;
  insert into school_admin.notice_lifecycle_log (school_id,campus_id,notice_id,action)
    values (new.school_id,new.campus_id,new.id,new.status);
  if new.status <> 'published' then return new; end if;

  if new.audience in ('school','campus') then
    insert into school_admin.notice_publication_events
      (school_id,campus_id,notice_id,recipient_kind,recipient_id,occurred_at)
    select new.school_id,new.campus_id,new.id,'member',m.id,new.published_at
    from school_admin.memberships m
    join school_admin.campuses c on c.school_id=m.school_id and c.id=m.campus_id and c.active
    where m.school_id=new.school_id and (new.audience='school' or m.campus_id=new.campus_id)
      and m.active and m.status='active'
    on conflict do nothing;
  else
    insert into school_admin.notice_publication_events
      (school_id,campus_id,notice_id,recipient_kind,recipient_id,occurred_at)
    select new.school_id,new.campus_id,new.id,'student',e.student_id,new.published_at
    from school_admin.enrollments e
    join school_admin.students st on st.school_id=e.school_id and st.campus_id=e.campus_id and st.id=e.student_id and st.status='active'
    join school_admin.schools s on s.id=e.school_id
    where e.school_id=new.school_id and e.campus_id=new.campus_id and e.class_id=new.class_id
      and e.effective_from <= (new.published_at at time zone s.timezone)::date
      and (e.effective_to is null or e.effective_to >= (new.published_at at time zone s.timezone)::date)
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger capture_notice_lifecycle after update of status on school_admin.announcements
  for each row execute function school_admin.capture_notice_lifecycle();

create function school_admin.process_due_announcements(p_retention_days integer)
returns table (published integer,expired integer) language plpgsql security definer set search_path = '' as $$
begin
  with due as (
    select a.id, a.expires_at <= now() as is_expired
    from school_admin.announcements a
    join school_admin.schools s on s.id=a.school_id
    join school_admin.campuses c on c.school_id=a.school_id and c.id=a.campus_id
    where (a.status in ('published','scheduled') and a.expires_at <= now())
      or (a.status='scheduled' and a.publish_at <= now() and s.active and c.active)
    order by least(a.publish_at,a.expires_at),a.id limit 100 for update of a skip locked
  ), processed as (
    update school_admin.announcements a set status=case when due.is_expired then 'expired' else 'published' end,
      published_at=case when due.is_expired then a.published_at else now() end,version=a.version+1
    from due where a.id=due.id returning a.status
  )
  select count(*) filter (where status='published'),count(*) filter (where status='expired') into published,expired from processed;

  if p_retention_days > 0 then
    delete from school_admin.notice_publication_events where (notice_id,recipient_kind,recipient_id) in (
      select notice_id,recipient_kind,recipient_id from school_admin.notice_publication_events
      where occurred_at < now() - make_interval(days => p_retention_days)
      order by occurred_at,notice_id limit 200 for update skip locked
    );
    delete from school_admin.notice_lifecycle_log where id in (
      select id from school_admin.notice_lifecycle_log where occurred_at < now() - make_interval(days => p_retention_days)
      order by occurred_at,id limit 200 for update skip locked
    );
  end if;
  return next;
end $$;
revoke all on function school_admin.capture_notice_lifecycle(),school_admin.process_due_announcements(integer) from public;
grant execute on function school_admin.process_due_announcements(integer) to school_admin_runtime;
