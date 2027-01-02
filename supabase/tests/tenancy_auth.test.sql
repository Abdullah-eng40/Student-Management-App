begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, pg_catalog;
select plan(33);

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


-- Use verified synthetic actor sessions; no host Auth or real records.
create temporary table tenancy_other as
 select * from school_admin.provision_school('80000000-0000-4000-8000-000000000098',
   'synthetic-pgtap-other', 'Other School', 'MAIN', 'Main Campus');
select ok(school_admin.start_session('80000000-0000-4000-8000-000000000099', repeat('a',64), 1),
 'authorized owner receives a scoped session');
select is(school_admin.archive_campus(repeat('a',64),(select campus_id from tenancy_seed)),
 'conflict', 'default campus cannot be archived');
select is(school_admin.archive_campus(repeat('a',64),(select campus_id from tenancy_other)),
 'missing', 'foreign campus cannot be archived');
create temporary table tenancy_branch as select school_admin.create_campus(repeat('a',64),'LAB','Lab',null) as id;
insert into school_admin.memberships(auth_user_id,school_id,campus_id,role,status,active)
 select '80000000-0000-4000-8000-000000000097', t.school_id, b.id, 'cashier','pending',false
 from tenancy_seed t cross join tenancy_branch b;
select is(school_admin.archive_campus(repeat('a',64),(select id from tenancy_branch)),
 'conflict', 'pending membership prevents campus archival');
update school_admin.memberships set status='active',active=true where auth_user_id='80000000-0000-4000-8000-000000000097';
select ok(school_admin.start_session('80000000-0000-4000-8000-000000000097', repeat('b',64), 1),
 'cashier receives a session only after activation');
select is((select count(*) from school_admin.tenant_campuses(repeat('b',64))),1::bigint,
 'cashier cannot see another campus in the same school');
select is(school_admin.archive_campus(repeat('b',64),(select id from tenancy_branch)),
 'forbidden','cashier cannot archive own campus');
select is((select count(*) from school_admin.tenant_memberships(repeat('b',64))),0::bigint,
 'cashier cannot read role administration records');
select ok(not has_function_privilege('authenticated','school_admin.provision_membership(text,uuid,text,text)','EXECUTE')
 and not has_function_privilege('anon','school_admin.archive_campus(text,uuid)','EXECUTE'),
 'direct Data API cannot provision or archive');
select ok(not school_admin.rotate_session(repeat('b',64),repeat('c',64),
 (select school_id from tenancy_other),(select campus_id from tenancy_other)),
 'cashier session cannot be switched to another school');
select ok(not has_function_privilege('anon','school_admin.tenant_campus_overview(text)','EXECUTE')
 and not has_function_privilege('authenticated','school_admin.tenant_campus_overview(text)','EXECUTE'),
 'direct Data API cannot read owner campus aggregates');
select is((select count(*) from school_admin.tenant_campus_overview(repeat('b',64))),0::bigint,
 'cashier cannot read aggregate campus counts');
select is((select count(*) from school_admin.tenant_campus_overview(repeat('a',64))),1::bigint,
 'owner aggregate contains only explicitly authorized owner campus');
select is((select id from school_admin.tenant_campus_overview(repeat('a',64))),
 (select campus_id from tenancy_seed), 'owner aggregate cannot disclose other campus or school');
select ok(not has_function_privilege('school_admin_runtime','school_admin.start_session(uuid,text,integer)','EXECUTE'),
 'runtime cannot bypass verified login timestamp');
select ok(not school_admin.begin_credential_change('80000000-0000-4000-8000-000000009999','80000000-0000-4000-8000-000000009998'),
 'identity without management membership cannot begin credential change');
select ok(school_admin.begin_credential_change('80000000-0000-4000-8000-000000000097','80000000-0000-4000-8000-000000009998'),
 'credential change blocks access before provider password update');
select is((select count(*) from school_admin.session_actor(repeat('b',64))),0::bigint,'all old sessions are revoked');
select ok(not school_admin.start_verified_session('80000000-0000-4000-8000-000000000097',repeat('d',64),1,clock_timestamp()),
 'new verified login is denied during pending password change');
select ok(not school_admin.begin_credential_change('80000000-0000-4000-8000-000000000097','80000000-0000-4000-8000-000000009997'),
 'concurrent credential change cannot replace the active barrier');
select ok(school_admin.finish_credential_change('80000000-0000-4000-8000-000000000097','80000000-0000-4000-8000-000000009998'),
 'only matching credential change can clear barrier after success');
select ok(not school_admin.start_verified_session('80000000-0000-4000-8000-000000000097',repeat('e',64),1,clock_timestamp()-interval '1 minute'),
 'a login authenticated before password reset cannot create a new session');
select ok(school_admin.start_verified_session('80000000-0000-4000-8000-000000000097',repeat('f',64),1,clock_timestamp()),
 'post-reset verified login can start session');
select * from finish();
rollback;
