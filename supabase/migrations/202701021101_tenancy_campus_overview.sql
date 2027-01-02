-- Cross-campus totals require an explicit active owner membership for each campus.
-- Never derive report scope from a requested school or campus identifier.
create function school_admin.tenant_campus_overview(p_hash text)
returns table (id uuid, name text, code text, active_students integer, active_members integer)
language sql security definer set search_path = ''
as $$
  select c.id, c.name, c.code,
    (select count(*)::integer from school_admin.students s
     where s.school_id = c.school_id and s.campus_id = c.id and s.status = 'active'),
    (select count(*)::integer from school_admin.memberships m
     where m.school_id = c.school_id and m.campus_id = c.id and m.active and m.status = 'active')
  from school_admin.session_actor(p_hash) actor
  join school_admin.memberships current_member on current_member.id = actor.member_id
  join school_admin.memberships authorized on authorized.auth_user_id = current_member.auth_user_id
    and authorized.school_id = actor.school_id and authorized.role = 'owner'
    and authorized.active and authorized.status = 'active'
  join school_admin.campuses c on c.school_id = actor.school_id and c.id = authorized.campus_id and c.active
  where actor.role = 'owner'
  order by c.name, c.id
$$;
revoke all on function school_admin.tenant_campus_overview(text) from public;
do $$
begin
  if exists(select 1 from pg_catalog.pg_roles where rolname='anon') then
    revoke all on function school_admin.tenant_campus_overview(text) from anon;
  end if;
  if exists(select 1 from pg_catalog.pg_roles where rolname='authenticated') then
    revoke all on function school_admin.tenant_campus_overview(text) from authenticated;
  end if;
end
$$;
grant execute on function school_admin.tenant_campus_overview(text) to school_admin_runtime;
