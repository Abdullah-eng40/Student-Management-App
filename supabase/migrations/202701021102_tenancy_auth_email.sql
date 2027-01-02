-- Durable credential-change barrier: a provider mutation cannot leave old app
-- sessions usable. An ambiguous provider result requires operator reconciliation.
create table school_admin.auth_credential_changes (
  auth_user_id uuid primary key,
  change_id uuid not null,
  pending boolean not null,
  changed_at timestamptz not null
);
revoke all on school_admin.auth_credential_changes from public, school_admin_runtime;
alter table school_admin.auth_credential_changes enable row level security;
alter table school_admin.auth_credential_changes force row level security;

create function school_admin.lock_auth_identity(p_identity uuid) returns void
language sql security definer set search_path = ''
as $$ select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_identity::text, 0)) $$;
revoke all on function school_admin.lock_auth_identity(uuid) from public;

create function school_admin.guard_session_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare identity uuid;
begin
  select auth_user_id into identity from school_admin.memberships where id = new.membership_id;
  perform school_admin.lock_auth_identity(identity);
  if exists(select 1 from school_admin.auth_credential_changes where auth_user_id=identity and pending) then
    raise exception 'Credential change pending' using errcode='42501';
  end if;
  return new;
end
$$;
revoke all on function school_admin.guard_session_insert() from public;
create trigger credential_change_session_guard before insert on school_admin.app_sessions
for each row execute function school_admin.guard_session_insert();

create function school_admin.start_verified_session(p_identity uuid, p_hash text, p_hours integer, p_attempt timestamptz)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if p_attempt is null or p_attempt > clock_timestamp() or p_attempt < clock_timestamp()-interval '1 minute' then return false; end if;
  perform school_admin.lock_auth_identity(p_identity);
  if exists(select 1 from school_admin.auth_credential_changes where auth_user_id=p_identity and (pending or changed_at >= p_attempt)) then
    return false;
  end if;
  return school_admin.start_session(p_identity,p_hash,p_hours);
end
$$;
revoke all on function school_admin.start_session(uuid,text,integer) from school_admin_runtime;
revoke all on function school_admin.start_verified_session(uuid,text,integer,timestamptz) from public;
grant execute on function school_admin.start_verified_session(uuid,text,integer,timestamptz) to school_admin_runtime;

create function school_admin.begin_credential_change(p_identity uuid, p_change uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if p_identity is null or p_change is null then return false; end if;
  perform school_admin.lock_auth_identity(p_identity);
  if not exists(select 1 from school_admin.memberships where auth_user_id=p_identity and status in ('pending','active','suspended'))
    or exists(select 1 from school_admin.auth_credential_changes where auth_user_id=p_identity and pending) then return false; end if;
  insert into school_admin.auth_credential_changes(auth_user_id,change_id,pending,changed_at)
    values(p_identity,p_change,true,clock_timestamp())
    on conflict(auth_user_id) do update set change_id=excluded.change_id,pending=true,changed_at=excluded.changed_at;
  update school_admin.app_sessions set revoked=true
    where not revoked and membership_id in (select id from school_admin.memberships where auth_user_id=p_identity);
  return true;
end
$$;
create function school_admin.finish_credential_change(p_identity uuid, p_change uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  perform school_admin.lock_auth_identity(p_identity);
  update school_admin.auth_credential_changes set pending=false,changed_at=clock_timestamp()
    where auth_user_id=p_identity and change_id=p_change and pending;
  return found;
end
$$;
revoke all on function school_admin.begin_credential_change(uuid,uuid), school_admin.finish_credential_change(uuid,uuid) from public;
grant execute on function school_admin.begin_credential_change(uuid,uuid), school_admin.finish_credential_change(uuid,uuid) to school_admin_runtime;

-- The target lock lasts through provider verification and activation in the same transaction.
create function school_admin.inactive_member_identity(p_hash text,p_member uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare identity uuid;
begin
  select case when m.status in ('pending','suspended') then m.auth_user_id else null end into identity
  from school_admin.session_actor(p_hash) actor join school_admin.memberships m
    on m.school_id=actor.school_id and m.campus_id=actor.campus_id
  where actor.role='owner' and m.id=p_member and m.role<>'owner'
  for update of m;
  return identity;
end
$$;
revoke all on function school_admin.inactive_member_identity(text,uuid) from public;
grant execute on function school_admin.inactive_member_identity(text,uuid) to school_admin_runtime;
