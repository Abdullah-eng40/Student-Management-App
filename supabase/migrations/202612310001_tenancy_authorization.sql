alter table school_admin.schools
  add column slug text unique default gen_random_uuid()::text not null,
  add column active boolean not null default true,
  add column admissions_enabled boolean not null default false,
  add column legal_name text,
  add column contact text,
  add column currency text not null default 'PKR',
  add column timezone text not null default 'Asia/Karachi',
  add column locale text not null default 'en';

alter table school_admin.campuses
  add column code text not null default gen_random_uuid()::text,
  add column contact text,
  add column is_default boolean not null default false,
  add unique (school_id, code);
update school_admin.campuses c set is_default = true
where c.id in (select distinct on (school_id) id from school_admin.campuses where active order by school_id, id);
create unique index one_default_campus on school_admin.campuses(school_id) where is_default;

alter table school_admin.memberships drop constraint memberships_role_check;
alter table school_admin.memberships add constraint memberships_role_check
  check (role in ('owner','approver','registrar','cashier','academic_coordinator','attendance','hr','inventory'));
alter table school_admin.memberships add column status text not null default 'active'
  check (status in ('pending','active','suspended','revoked'));
update school_admin.memberships set status = 'suspended' where not active;
alter table school_admin.memberships add check (active = (status = 'active'));
create index app_sessions_membership on school_admin.app_sessions(membership_id);

create or replace function school_admin.admissions_staff()
returns table (id uuid, label text, can_manage_intake_fields boolean)
language sql security definer stable set search_path = ''
as $$
  select m.id, coalesce(nullif(m.display_name, ''), initcap(m.role) || ' ' || left(m.id::text, 8)), m.can_manage_intake_fields
  from school_admin.memberships m
  where m.active and m.status = 'active' and m.role in ('owner','approver','registrar')
    and m.school_id = nullif(current_setting('school_admin.school_id', true), '')::uuid
    and m.campus_id = nullif(current_setting('school_admin.campus_id', true), '')::uuid;
$$;

drop function school_admin.session_actor(text);
create function school_admin.session_actor(p_token_hash text)
returns table (member_id uuid, school_id uuid, campus_id uuid, can_approve boolean, role text, admissions_enabled boolean)
language sql security definer set search_path = ''
as $$
  select m.id, m.school_id, m.campus_id, m.role in ('owner','approver'), m.role, school.admissions_enabled
  from school_admin.app_sessions session
  join school_admin.memberships m on m.id = session.membership_id and m.active and m.status = 'active'
  join school_admin.campuses c on c.id = m.campus_id and c.school_id = m.school_id and c.active
  join school_admin.schools school on school.id = m.school_id and school.active
  where session.token_hash = p_token_hash and not session.revoked and session.expires_at > now()
  for share of session, m, c, school;
$$;

create or replace function school_admin.start_session(p_auth_user_id uuid, p_token_hash text, p_hours integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare active_membership uuid;
begin
  if p_hours is null or p_hours not between 1 and 24 then return false; end if;
  select m.id into active_membership
  from school_admin.memberships m
  join school_admin.campuses c on c.id = m.campus_id and c.school_id = m.school_id and c.active
  join school_admin.schools s on s.id = m.school_id and s.active
  where m.active and m.status = 'active' and m.auth_user_id = p_auth_user_id
  order by s.slug, c.is_default desc, c.code, m.id limit 1;
  if active_membership is null then return false; end if;
  insert into school_admin.app_sessions (token_hash, membership_id, expires_at)
    values (p_token_hash, active_membership, now() + make_interval(hours => p_hours));
  return true;
end
$$;

create function school_admin.session_scopes(p_hash text)
returns table (school_id uuid, campus_id uuid, school_name text, campus_name text)
language sql security definer set search_path = ''
as $$
  select s.id, c.id, s.name, c.name
  from school_admin.session_actor(p_hash) actor
  join school_admin.memberships current_member on current_member.id = actor.member_id
  join school_admin.memberships target on target.auth_user_id = current_member.auth_user_id and target.active and target.status = 'active'
  join school_admin.schools s on s.id = target.school_id and s.active
  join school_admin.campuses c on c.id = target.campus_id and c.school_id = s.id and c.active
  order by s.name, c.name, s.id, c.id;
$$;

create function school_admin.rotate_session(p_old_hash text, p_new_hash text, p_school uuid, p_campus uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare old_session record;
declare target_id uuid;
begin
  select m.auth_user_id, s.expires_at into old_session
  from school_admin.app_sessions s join school_admin.memberships m on m.id = s.membership_id
  where s.token_hash = p_old_hash and not s.revoked and s.expires_at > now()
  for update of s;
  if not found or not exists (select 1 from school_admin.session_actor(p_old_hash)) then return false; end if;
  select m.id into target_id
  from school_admin.memberships m
  join school_admin.schools s on s.id = m.school_id and s.active
  join school_admin.campuses c on c.id = m.campus_id and c.school_id = m.school_id and c.active
  where m.auth_user_id = old_session.auth_user_id and m.active and m.status = 'active'
    and m.school_id = p_school and m.campus_id = p_campus for share of m, s, c;
  if target_id is null then return false; end if;
  update school_admin.app_sessions set revoked = true where token_hash = p_old_hash;
  insert into school_admin.app_sessions (token_hash, membership_id, expires_at)
    values (p_new_hash, target_id, old_session.expires_at);
  return true;
end
$$;

create function school_admin.revoke_session(p_hash text)
returns void language sql security definer set search_path = ''
as $$
  update school_admin.app_sessions set revoked = true where token_hash = p_hash;
$$;

create function school_admin.tenant_memberships(p_hash text)
returns table (id uuid, role text, status text, label text)
language sql security definer set search_path = ''
as $$
  select m.id, m.role, m.status, coalesce(nullif(m.display_name,''), initcap(m.role) || ' ' || left(m.id::text, 8))
  from school_admin.session_actor(p_hash) actor join school_admin.memberships m
    on m.school_id = actor.school_id and m.campus_id = actor.campus_id
  where actor.role = 'owner'
  order by m.display_name nulls last, m.id limit 250;
$$;

create function school_admin.change_membership(p_hash text, p_member uuid, p_role text, p_status text)
returns text language plpgsql security definer set search_path = ''
as $$
declare actor record;
declare target record;
begin
  select * into actor from school_admin.session_actor(p_hash);
  if not found or actor.role <> 'owner' or p_role is null
    or p_role not in ('approver','registrar','cashier','academic_coordinator','attendance','hr','inventory')
    or p_status is null or p_status not in ('pending','active','suspended','revoked') then return 'forbidden'; end if;
  select m.role, m.status into target from school_admin.memberships m
  where m.id = p_member and m.school_id = actor.school_id and m.campus_id = actor.campus_id for update;
  if not found then return 'missing'; end if;
  if target.role = 'owner' then return 'forbidden'; end if;
  if target.status = 'revoked' and p_status <> 'revoked' then return 'conflict'; end if;
  if target.role is distinct from p_role or target.status is distinct from p_status then
    update school_admin.memberships set role = p_role, status = p_status, active = p_status = 'active',
      can_manage_intake_fields = false where id = p_member;
    update school_admin.app_sessions set revoked = true where membership_id = p_member and not revoked;
  end if;
  return 'ok';
end
$$;

revoke all on function school_admin.session_actor(text), school_admin.session_scopes(text),
  school_admin.rotate_session(text,text,uuid,uuid), school_admin.revoke_session(text),
  school_admin.tenant_memberships(text), school_admin.change_membership(text,uuid,text,text) from public;
grant execute on function school_admin.session_actor(text), school_admin.session_scopes(text),
  school_admin.rotate_session(text,text,uuid,uuid), school_admin.revoke_session(text),
  school_admin.tenant_memberships(text), school_admin.change_membership(text,uuid,text,text) to school_admin_runtime;

-- This bootstrap is reserved for the trusted database operator. No application or Data API role can invoke it.
create function school_admin.provision_school(p_owner uuid, p_slug text, p_name text, p_code text, p_campus_name text)
returns table (school_id uuid, campus_id uuid)
language plpgsql security definer set search_path = ''
as $$
declare tenant uuid;
declare branch uuid;
begin
  if p_owner is null or p_slug is null or p_slug !~ '^[a-z0-9][a-z0-9-]{1,62}$'
    or nullif(btrim(p_name), '') is null or length(p_name) > 150
    or p_code is null or p_code !~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'
    or nullif(btrim(p_campus_name), '') is null or length(p_campus_name) > 150 then
    raise exception 'Invalid school provisioning values' using errcode = '22023';
  end if;
  insert into school_admin.schools (id, slug, name) values (gen_random_uuid(), p_slug, btrim(p_name))
    on conflict (slug) do nothing returning id into tenant;
  if tenant is not null then
    insert into school_admin.campuses (id, school_id, code, name, is_default)
      values (gen_random_uuid(), tenant, p_code, btrim(p_campus_name), true) returning id into branch;
    insert into school_admin.memberships (auth_user_id, school_id, campus_id, role, can_manage_intake_fields)
      values (p_owner, tenant, branch, 'owner', true);
    return query select tenant, branch;
    return;
  end if;
  return query select s.id, c.id from school_admin.schools s
    join school_admin.campuses c on c.school_id = s.id and c.is_default
    join school_admin.memberships m on m.school_id = s.id and m.campus_id = c.id and m.role = 'owner'
    where s.slug = p_slug and m.auth_user_id = p_owner;
end
$$;

create function school_admin.tenant_campuses(p_hash text)
returns table (id uuid, code text, name text, active boolean, "isDefault" boolean, contact text)
language sql security definer set search_path = ''
as $$
  select c.id, c.code, c.name, c.active, c.is_default, c.contact
  from school_admin.session_actor(p_hash) actor join school_admin.campuses c on c.school_id = actor.school_id
  where actor.role = 'owner' or c.id = actor.campus_id
  order by c.is_default desc, c.name, c.id limit 250;
$$;

create function school_admin.create_campus(p_hash text, p_code text, p_name text, p_contact text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor record;
declare campus uuid;
begin
  select * into actor from school_admin.session_actor(p_hash);
  if not found or actor.role <> 'owner' then return null; end if;
  insert into school_admin.campuses (id, school_id, code, name, contact)
    values (gen_random_uuid(), actor.school_id, p_code, p_name, p_contact)
    on conflict (school_id, code) do nothing returning id into campus;
  return campus;
end
$$;

create function school_admin.archive_campus(p_hash text, p_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare actor record;
declare target record;
begin
  select * into actor from school_admin.session_actor(p_hash);
  if not found or actor.role <> 'owner' then return 'forbidden'; end if;
  select c.is_default, c.active into target from school_admin.campuses c
    where c.id = p_id and c.school_id = actor.school_id for update;
  if not found then return 'missing'; end if;
  if not target.active then return 'ok'; end if;
  if target.is_default or exists (
    select 1 from school_admin.memberships m where m.school_id = actor.school_id and m.campus_id = p_id and m.status in ('active','pending')
  ) or exists (
    select 1 from school_admin.enrollments e where e.school_id = actor.school_id and e.campus_id = p_id and e.effective_to is null
  ) then return 'conflict'; end if;
  update school_admin.campuses set active = false where id = p_id and school_id = actor.school_id;
  return 'ok';
end
$$;

create function school_admin.provision_membership(p_hash text, p_identity uuid, p_role text, p_label text)
returns table (id uuid, role text, status text)
language plpgsql security definer set search_path = ''
as $$
declare actor record;
begin
  select * into actor from school_admin.session_actor(p_hash);
  if not found or actor.role <> 'owner' or p_role is null
    or p_role not in ('approver','registrar','cashier','academic_coordinator','attendance','hr','inventory') then return; end if;
  insert into school_admin.memberships (auth_user_id, school_id, campus_id, role, status, active, display_name)
    values (p_identity, actor.school_id, actor.campus_id, p_role, 'pending', false, p_label)
    on conflict (auth_user_id, school_id, campus_id) do nothing;
  return query select m.id, m.role, m.status from school_admin.memberships m
    where m.auth_user_id = p_identity and m.school_id = actor.school_id and m.campus_id = actor.campus_id;
end
$$;

create function school_admin.update_school(p_hash text, p_name text, p_legal_name text, p_contact text,
  p_currency text, p_timezone text, p_locale text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare actor record;
begin
  select * into actor from school_admin.session_actor(p_hash);
  if not found or actor.role <> 'owner'
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then return false; end if;
  update school_admin.schools set name = p_name, legal_name = p_legal_name, contact = p_contact,
    currency = p_currency, timezone = p_timezone, locale = p_locale where id = actor.school_id;
  return found;
end
$$;

grant select (slug, legal_name, contact, currency, timezone, locale) on school_admin.schools to school_admin_runtime;
revoke all on function school_admin.provision_school(uuid,text,text,text,text), school_admin.tenant_campuses(text),
  school_admin.create_campus(text,text,text,text), school_admin.archive_campus(text,uuid),
  school_admin.provision_membership(text,uuid,text,text), school_admin.update_school(text,text,text,text,text,text,text) from public;
grant execute on function school_admin.tenant_campuses(text), school_admin.create_campus(text,text,text,text),
  school_admin.archive_campus(text,uuid), school_admin.provision_membership(text,uuid,text,text),
  school_admin.update_school(text,text,text,text,text,text,text) to school_admin_runtime;
