-- Check the affected parent row under a lock shared by all catalog writers.
create function school_admin.catalog_class_reference(p_school uuid,p_campus uuid,p_class uuid)
returns school_admin.classes language plpgsql security definer set search_path = ''
as $$
declare target school_admin.classes;
begin
  select * into target from school_admin.classes
    where (school_id,campus_id,id)=(p_school,p_campus,p_class) for no key update;
  if not found then raise foreign_key_violation using message='Class reference is outside scope'; end if;
  if target.archived_at is not null then
    raise check_violation using message='An archived class cannot receive new records';
  end if;
  return target;
end;
$$;

create function school_admin.catalog_active_class_child()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare target school_admin.classes;
begin
  target := school_admin.catalog_class_reference(new.school_id,new.campus_id,new.class_id);
  if tg_table_name = 'enrollments' then
    if new.section_id is not null then
      perform from school_admin.sections s where (s.school_id,s.campus_id,s.class_id,s.id)=
        (new.school_id,new.campus_id,target.id,new.section_id) and s.archived_at is null for share;
      if not found then raise foreign_key_violation using message='Section reference is unavailable'; end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger catalog_active_enrollment before insert or update of school_id,campus_id,class_id,year_id,section_id
  on school_admin.enrollments for each row execute function school_admin.catalog_active_class_child();
create trigger catalog_active_application before insert or update of school_id,campus_id,class_id,year_id
  on school_admin.applications for each row execute function school_admin.catalog_active_class_child();
create trigger catalog_active_section before insert or update of school_id,campus_id,class_id
  on school_admin.sections for each row execute function school_admin.catalog_active_class_child();

create function school_admin.catalog_valid_parent_year()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare parent school_admin.academic_years;
begin
  select * into parent from school_admin.academic_years
    where (school_id,campus_id,id)=(new.school_id,new.campus_id,new.year_id) for share;
  if not found then raise foreign_key_violation using message='Academic year reference is outside scope'; end if;
  if parent.archived_at is not null then raise check_violation using message='The academic year is archived'; end if;
  if tg_table_name = 'academic_terms' then
    if new.starts_on < parent.starts_on or new.ends_on > parent.ends_on then
      raise check_violation using message='The term must fit inside the academic year';
    end if;
  end if;
  return new;
end;
$$;
create trigger catalog_term_year before insert or update of year_id,starts_on,ends_on
  on school_admin.academic_terms for each row execute function school_admin.catalog_valid_parent_year();
create trigger catalog_class_year before insert or update of year_id
  on school_admin.classes for each row execute function school_admin.catalog_valid_parent_year();

create function school_admin.catalog_check_assignment()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare target school_admin.classes;
declare parent school_admin.academic_years;
declare person school_admin.staff;
begin
  if new.archived_at is not null then return new; end if;
  target := school_admin.catalog_class_reference(new.school_id,new.campus_id,new.class_id);
  select * into parent from school_admin.academic_years where (school_id,campus_id,id)=
    (new.school_id,new.campus_id,target.year_id) for share;
  if parent.archived_at is not null or new.starts_on < parent.starts_on or new.starts_on > parent.ends_on
    or new.ends_on > parent.ends_on then
    raise check_violation using message='The assignment must fit inside an active academic year';
  end if;
  select * into person from school_admin.staff where (school_id,campus_id,id)=
    (new.school_id,new.campus_id,new.staff_id) for share;
  if not found then raise foreign_key_violation using message='Staff reference is outside scope'; end if;
  if tg_op = 'INSERT' and (not person.active or person.archived_at is not null) then
    raise check_violation using message='Archived or inactive staff cannot receive new assignments';
  end if;
  if new.section_id is not null then
    perform from school_admin.sections where (school_id,campus_id,class_id,id)=
      (new.school_id,new.campus_id,new.class_id,new.section_id) and archived_at is null for share;
    if not found then raise foreign_key_violation using message='Section reference is unavailable'; end if;
  end if;
  if new.subject_id is not null then
    perform from school_admin.subjects where (school_id,campus_id,id)=
      (new.school_id,new.campus_id,new.subject_id) and archived_at is null for share;
    if not found then raise foreign_key_violation using message='Subject reference is unavailable'; end if;
  end if;
  if exists (
    select 1 from school_admin.staff_assignments a
    where (a.school_id,a.campus_id,a.class_id)=(new.school_id,new.campus_id,new.class_id)
      and a.id <> new.id and a.archived_at is null
      and a.section_id is not distinct from new.section_id
      and a.starts_on <= coalesce(new.ends_on,parent.ends_on)
      and coalesce(a.ends_on,parent.ends_on) >= new.starts_on
      and ((new.is_primary and a.is_primary)
        or (a.staff_id = new.staff_id and a.subject_id is not distinct from new.subject_id))
  ) then raise check_violation using message='That assignment overlaps an existing assignment'; end if;
  return new;
end;
$$;
create trigger catalog_assignment_parent before insert or update of ends_on,is_primary,archived_at
  on school_admin.staff_assignments for each row execute function school_admin.catalog_check_assignment();

create function school_admin.catalog_guard_archive()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare local_today date;
declare in_use boolean;
begin
  if old.archived_at is not null or new.archived_at is null then return new; end if;
  select (now() at time zone timezone)::date into local_today
    from school_admin.schools where id=old.school_id;
  if tg_table_name = 'classes' then
    select exists (select from school_admin.enrollments where class_id=old.id)
        or exists (select from school_admin.sections where class_id=old.id and archived_at is null)
        or exists (select from school_admin.staff_assignments a
          join school_admin.academic_years y on y.id=old.year_id
          where a.class_id=old.id and a.archived_at is null and coalesce(a.ends_on,y.ends_on)>=local_today)
        or exists (select from school_admin.applications where class_id=old.id
          and status not in ('admitted','withdrawn','rejected'))
      into in_use;
  elsif tg_table_name = 'academic_years' then
    select exists (select from school_admin.classes where year_id=old.id and archived_at is null)
        or exists (select from school_admin.academic_terms where year_id=old.id and archived_at is null)
      into in_use;
  elsif tg_table_name = 'sections' then
    select exists (select from school_admin.enrollments where section_id=old.id)
        or exists (select from school_admin.staff_assignments where section_id=old.id
          and archived_at is null and (ends_on is null or ends_on>=local_today)) into in_use;
  elsif tg_table_name = 'subjects' then
    select exists (select from school_admin.staff_assignments where subject_id=old.id
      and archived_at is null and (ends_on is null or ends_on>=local_today)) into in_use;
  end if;
  if in_use then raise check_violation using message='Archive is blocked by dependent records'; end if;
  return new;
end;
$$;
create trigger catalog_class_archive before update of archived_at on school_admin.classes
  for each row execute function school_admin.catalog_guard_archive();
create trigger catalog_year_archive before update of archived_at on school_admin.academic_years
  for each row execute function school_admin.catalog_guard_archive();
create trigger catalog_section_archive before update of archived_at on school_admin.sections
  for each row execute function school_admin.catalog_guard_archive();
create trigger catalog_subject_archive before update of archived_at on school_admin.subjects
  for each row execute function school_admin.catalog_guard_archive();

create function school_admin.catalog_year_date_edit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (new.starts_on,new.ends_on) is not distinct from (old.starts_on,old.ends_on) then return new; end if;
  if exists (select from school_admin.academic_terms t where t.year_id=old.id
      and (t.starts_on<new.starts_on or t.ends_on>new.ends_on))
    or exists (select from school_admin.enrollments e where e.year_id=old.id
      and (e.effective_from<new.starts_on or e.effective_from>new.ends_on or e.effective_to>new.ends_on))
    or exists (select from school_admin.staff_assignments a join school_admin.classes c on c.id=a.class_id
      where c.year_id=old.id and (a.starts_on<new.starts_on or a.starts_on>new.ends_on or a.ends_on>new.ends_on))
    or exists (select from school_admin.promotion_jobs j where j.approved_at is null
      and (j.source_year_id=old.id or j.target_year_id=old.id))
  then raise check_violation using message='Dates cannot move outside dependent academic records or pending rollover review'; end if;
  return new;
end;
$$;
create trigger catalog_year_bounds before update of starts_on,ends_on on school_admin.academic_years
  for each row execute function school_admin.catalog_year_date_edit();

revoke all on function school_admin.catalog_class_reference(uuid,uuid,uuid),
  school_admin.catalog_active_class_child(),school_admin.catalog_valid_parent_year(),
  school_admin.catalog_check_assignment(),school_admin.catalog_guard_archive(),
  school_admin.catalog_year_date_edit() from public;
