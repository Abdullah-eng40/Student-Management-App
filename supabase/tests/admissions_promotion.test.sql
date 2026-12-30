begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, pg_catalog;

select plan(3);

-- Use the PRD relation names so the checks also work in a private application schema.
select ok(exists (
  select 1
  from pg_index as index_definition
  join pg_class as application on application.oid = index_definition.indrelid
  join pg_attribute as student_link
    on student_link.attrelid = application.oid and student_link.attnum = index_definition.indkey[0]
  where application.relname = 'applications'
    and student_link.attname = 'consumed_student_id'
    and index_definition.indisunique
    and index_definition.indisvalid
    and index_definition.indnkeyatts = 1
), 'FR-STU-005 prevents multiple applications from consuming the same student');

-- A composite key protects the student relationship even when a writer bypasses the UI.
with student_links as (
  select source_table.relname as source_name,
    array_agg(source_column.attname order by source_column.attname) as source_columns,
    array_agg(target_column.attname order by target_column.attname) as target_columns
  from pg_constraint as relation_constraint
  join pg_class as source_table on source_table.oid = relation_constraint.conrelid
  join pg_class as target_table on target_table.oid = relation_constraint.confrelid
  cross join lateral unnest(relation_constraint.conkey, relation_constraint.confkey)
    as column_pair(source_attnum, target_attnum)
  join pg_attribute as source_column
    on source_column.attrelid = source_table.oid and source_column.attnum = column_pair.source_attnum
  join pg_attribute as target_column
    on target_column.attrelid = target_table.oid and target_column.attnum = column_pair.target_attnum
  where relation_constraint.contype = 'f' and relation_constraint.convalidated
    and target_table.relname = 'students'
    and (source_column.attname = 'school_id') = (target_column.attname = 'school_id')
  group by relation_constraint.oid, source_table.relname
)
select ok(exists (
  select 1 from student_links
  where source_name = 'applications'
    and source_columns = array['consumed_student_id', 'school_id']::name[]
    and target_columns = array['id', 'school_id']::name[]
), 'FR-STU-005 scopes the consumed student link to the application school')
union all
select ok(exists (
  select 1 from student_links
  where source_name = 'enrollments'
    and source_columns = array['school_id', 'student_id']::name[]
    and target_columns = array['id', 'school_id']::name[]
), 'FR-STU-005 and 006 scope new enrollments to the student school');

select * from finish();
rollback;
