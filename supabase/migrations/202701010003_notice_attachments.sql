-- Extend the existing shared file staging and cleanup tables for notice ownership.
alter table school_admin.admission_files
  alter column application_id drop not null,
  add column notice_id uuid,
  add foreign key (school_id,campus_id,notice_id) references school_admin.announcements(school_id,campus_id,id),
  add check (num_nonnulls(application_id,notice_id)=1),
  drop constraint admission_files_mime_check,
  drop constraint admission_files_bytes_check;
alter table school_admin.admission_files add check (
  (application_id is not null and bytes between 1 and 5242880
    and mime in ('application/pdf','image/jpeg','image/png','image/webp'))
  or (notice_id is not null and bytes between 1 and 12582912
    and mime in ('application/pdf','image/jpeg','image/png','image/gif','image/webp',
      'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'))
);
create index notice_files_state on school_admin.admission_files (notice_id,state,expires_at) where notice_id is not null;
create unique index notice_one_finalized_file on school_admin.admission_files (notice_id) where state='finalized' and notice_id is not null;

alter table school_admin.admission_file_chunks drop constraint admission_file_chunks_chunk_index_check;
alter table school_admin.admission_file_chunks add check (chunk_index between 0 and 5);
grant update (expires_at,cleanup_lease_until) on school_admin.admission_files to school_admin_runtime;

-- Published school-wide notice files inherit the active announcement's read access.
-- Draft, staged, withdrawn and expired cross-campus file access remains denied.
create policy school_notice_file_read on school_admin.admission_files for select to school_admin_runtime using (
  notice_id is not null and state='finalized' and exists (
    select 1 from school_admin.announcements a
    where a.id=notice_id and a.audience='school' and a.status='published' and a.published_at<=now() and a.expires_at>now()
  )
);

drop function school_admin.claim_expired_admission_files();
create function school_admin.claim_expired_admission_files(p_notice_files boolean default false)
returns table(id uuid,school_id uuid,campus_id uuid,application_id uuid,notice_id uuid,filename text)
language sql security definer set search_path = '' as $$
  with picked as (
    select f.id from school_admin.admission_files f
    where (f.notice_id is not null) = p_notice_files and
      ((f.state='staging' and f.expires_at<=now())
        or (f.state='cleaning' and coalesce(f.cleanup_lease_until,'-infinity')<=now()))
    order by f.expires_at,f.id limit 10 for update skip locked
  ), claimed as (
    update school_admin.admission_files f set state='cleaning',cleanup_lease_until=now()+interval '10 minutes'
    from picked where f.id=picked.id returning f.*
  )
  select c.id,c.school_id,c.campus_id,c.application_id,c.notice_id,c.filename from claimed c;
$$;
revoke all on function school_admin.claim_expired_admission_files(boolean) from public;
grant execute on function school_admin.claim_expired_admission_files(boolean) to school_admin_runtime;

do $$
begin
  if to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null then
    insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
      values ('school-notices-private','school-notices-private',false,12582912,
        array['application/pdf','image/jpeg','image/png','image/gif','image/webp','application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
      on conflict (id) do update set public=false,file_size_limit=12582912,allowed_mime_types=excluded.allowed_mime_types;
    execute 'create policy notice_files_direct_denial on storage.objects as restrictive for all to anon,authenticated
      using (bucket_id <> ''school-notices-private'') with check (bucket_id <> ''school-notices-private'')';
  end if;
end $$;
