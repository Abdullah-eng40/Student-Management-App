begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, pg_catalog;
select plan(11);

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
insert into school_admin.schools(id,name) values ('a0000000-0000-4000-8000-000000000001','Synthetic TAP school');
insert into school_admin.campuses(id,school_id,name) values
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','A1'),
 ('b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','A2');
insert into school_admin.academic_years(id,school_id,campus_id,name,starts_on,ends_on) values
 ('c0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','Year','2026-01-01','2026-12-31'),
 ('c0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000002','Year','2026-01-01','2026-12-31');
insert into school_admin.classes(id,school_id,campus_id,year_id,name) values
 ('d0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','Grade Ten');
select throws_ok($$
  insert into school_admin.classes(id,school_id,campus_id,year_id,name) values
  ('d0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','  grade    TEN ')
$$,'23505',null,'database rejects a differently-cased and spaced duplicate');
select lives_ok($$
  insert into school_admin.classes(id,school_id,campus_id,year_id,name) values
  ('d0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000002','Grade Ten')
$$,'the same label may exist in another campus');
insert into school_admin.staff(id,school_id,campus_id,name,employee_no) values
 ('e0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','Synthetic Tutor','TAP-001');
select throws_ok($$
  insert into school_admin.staff_assignments(school_id,campus_id,class_id,staff_id,starts_on)
  values ('a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001',
    'd0000000-0000-4000-8000-000000000002','e0000000-0000-4000-8000-000000000001','2026-01-01')
$$,'23503',null,'a staff assignment cannot reference a different campus class');
select * from finish();
rollback;
