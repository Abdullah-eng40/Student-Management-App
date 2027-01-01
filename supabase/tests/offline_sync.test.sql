begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, pg_catalog;
select plan(10);
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='school_admin.sync_devices'::regclass),
  'device grants enforce force RLS');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='school_admin.sync_changes'::regclass),
  'journal enforces force RLS');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='school_admin.school_change_counters'::regclass),
  'school counters enforce force RLS');
select ok(not has_table_privilege('school_admin_runtime','school_admin.sync_changes','INSERT'),
  'runtime cannot fabricate journal entries');
select ok(not has_table_privilege('school_admin_runtime','school_admin.sync_changes','DELETE'),
  'runtime cannot prune journal entries');
select ok(not has_column_privilege('school_admin_runtime','school_admin.school_change_counters','cursor','UPDATE'),
  'runtime cannot advance a school cursor');
select ok(not has_function_privilege('school_admin_runtime','school_admin.record_notice_sync_change()','EXECUTE'),
  'runtime cannot directly execute journal trigger');
select ok(not has_table_privilege('anon','school_admin.sync_devices','SELECT') and not has_table_privilege('authenticated','school_admin.sync_devices','SELECT'),
  'Data API roles cannot read device grants');
select ok(not has_table_privilege('anon','school_admin.sync_changes','SELECT') and not has_table_privilege('authenticated','school_admin.sync_changes','SELECT'),
  'Data API roles cannot read notice journal');
set local role school_admin_runtime;
select is((select count(*) from school_admin.sync_devices),0::bigint,'unscoped runtime cannot see device grants');
reset role;
select * from finish();
rollback;
