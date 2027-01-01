begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, pg_catalog;
select plan(8);

select ok(exists (
  select 1 from pg_indexes where schemaname='school_admin' and tablename='classes'
    and indexdef like 'CREATE UNIQUE INDEX%normalized_catalog_name%'
), 'class names have database-enforced normalized uniqueness');

select ok(to_regclass('school_admin.sections') is not null, 'class sections have a durable catalog');
select ok(to_regclass('school_admin.staff_assignments') is not null, 'dated staffing is persisted');
select ok(exists (
  select 1 from pg_class where oid=to_regclass('school_admin.staff_assignments')
  and relrowsecurity and relforcerowsecurity
), 'staff assignments enforce forced RLS');
select ok(exists (
  select 1 from pg_constraint where conrelid=to_regclass('school_admin.staff_assignments')
    and contype='f' and pg_get_constraintdef(oid) like 'FOREIGN KEY (school_id, campus_id, class_id)%'
), 'assignments cannot reference a class in a different scope');
select ok(coalesce(not has_table_privilege('school_admin_runtime',
  to_regclass('school_admin.staff_assignments'), 'DELETE'), false), 'runtime cannot erase staffing history');
select ok(exists (
  select 1 from pg_trigger where tgrelid=to_regclass('school_admin.enrollments')
    and not tgisinternal and tgname='catalog_active_enrollment'
), 'enrollment writes guard against archived classes');
select ok(exists (
  select 1 from pg_trigger where tgrelid=to_regclass('school_admin.classes')
    and not tgisinternal and tgname='catalog_class_archive'
), 'class archive validates dependent rows under concurrent writes');
select * from finish();
rollback;
