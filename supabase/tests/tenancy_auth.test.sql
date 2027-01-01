begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, pg_catalog;
select plan(10);

select ok(not has_table_privilege('school_admin_runtime', 'school_admin.app_sessions', 'SELECT'),
  'runtime cannot read session hashes directly');
select ok(not has_table_privilege('school_admin_runtime', 'school_admin.memberships', 'SELECT'),
  'runtime cannot read unscoped membership identities');
select ok(not has_column_privilege('school_admin_runtime', 'school_admin.schools', 'admissions_enabled', 'UPDATE'),
  'runtime cannot enable gated admissions');
select ok(not has_function_privilege('school_admin_runtime', 'school_admin.provision_school(uuid,text,text,text,text)', 'EXECUTE'),
  'runtime cannot execute protected first-owner provisioning');
select ok(exists (select 1 from pg_roles where rolname = 'school_admin_runtime' and not (rolsuper or rolbypassrls)),
  'runtime role cannot bypass row-level security');
select ok(not has_function_privilege('anon', 'school_admin.session_actor(text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'school_admin.session_actor(text)', 'EXECUTE'),
  'Data API roles cannot execute scoped session lookup');

create temporary table tenancy_seed as
  select * from school_admin.provision_school('80000000-0000-4000-8000-000000000099',
    'synthetic-pgtap-tenancy', 'Synthetic pgTAP School', 'MAIN', 'Main Campus');
select is((select count(*) from tenancy_seed), 1::bigint, 'operator provisioning returns one school and campus');
select is((
  select campus_id from school_admin.provision_school('80000000-0000-4000-8000-000000000099',
    'synthetic-pgtap-tenancy', 'Synthetic pgTAP School', 'MAIN', 'Main Campus')
), (select campus_id from tenancy_seed), 'operator retry returns the existing default campus');
select is((
  select count(*) from school_admin.campuses c join tenancy_seed t on c.school_id = t.school_id where c.is_default
), 1::bigint, 'school has exactly one default campus after retry');
select is((select admissions_enabled from school_admin.schools s join tenancy_seed t on s.id = t.school_id),
  false, 'new schools start with the admissions release gate closed');

select * from finish();
rollback;
