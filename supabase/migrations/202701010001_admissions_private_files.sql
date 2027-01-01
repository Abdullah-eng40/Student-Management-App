-- Admissions-only slice of the shared private-file ingress service.
-- Not applied to hosted projects by the acceptance runner.
create table school_admin.admission_files (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  campus_id uuid not null,
  application_id uuid not null,
  member_id uuid not null,
  filename text not null check (char_length(filename) between 1 and 150),
  mime text not null check (mime in ('application/pdf','image/jpeg','image/png','image/webp')),
  bytes integer not null check (bytes between 1 and 5242880),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  state text not null default 'staging' check (state in ('staging','finalized','cleaning','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '1 hour'),
  finalized_at timestamptz,
  chunk_hashes text[] not null default '{}',
  cleanup_lease_until timestamptz,
  unique (school_id,campus_id,id),
  foreign key (school_id,campus_id,application_id) references school_admin.applications(school_id,campus_id,id),
  foreign key (school_id,campus_id,member_id) references school_admin.memberships(school_id,campus_id,id),
  check ((state = 'finalized') = (finalized_at is not null)),
  check (cardinality(chunk_hashes) = case when state = 'finalized' then (bytes+2097151)/2097152 else 0 end)
);
create index admission_files_application on school_admin.admission_files (school_id,campus_id,application_id,created_at,id);
create index admission_files_expiry on school_admin.admission_files (expires_at) where state in ('staging','cleaning');
create table school_admin.admission_file_chunks (
  school_id uuid not null,
  campus_id uuid not null,
  file_id uuid not null,
  chunk_index integer not null check (chunk_index between 0 and 2),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  content bytea not null check (octet_length(content) between 1 and 2097152),
  primary key (file_id,chunk_index),
  foreign key (school_id,campus_id,file_id) references school_admin.admission_files(school_id,campus_id,id)
);
do $$
declare relation text;
begin
  foreach relation in array array['admission_files','admission_file_chunks'] loop
    execute format('alter table school_admin.%I enable row level security', relation);
    execute format('alter table school_admin.%I force row level security', relation);
    execute format($policy$create policy campus_scope on school_admin.%I to school_admin_runtime
      using (school_id = nullif(current_setting('school_admin.school_id',true),'')::uuid
        and campus_id = nullif(current_setting('school_admin.campus_id',true),'')::uuid)$policy$,relation);
  end loop;
end $$;
revoke all on school_admin.admission_files,school_admin.admission_file_chunks from public;
grant select,insert,update (state,finalized_at,chunk_hashes) on school_admin.admission_files to school_admin_runtime;
grant select,insert,delete on school_admin.admission_file_chunks to school_admin_runtime;

-- Claim only expired, unreferenced objects. A finalization holds the file row lock until
-- its reference commits; a cleanup claim cannot race that operation. The lease survives crashes.
create function school_admin.claim_expired_admission_files()
returns table(id uuid,school_id uuid,campus_id uuid,application_id uuid,filename text)
language sql security definer set search_path = ''
as $$
  with picked as (
    select f.id from school_admin.admission_files f
    where (f.state = 'staging' and f.expires_at <= now())
       or (f.state = 'cleaning' and f.cleanup_lease_until <= now())
    order by f.expires_at, f.id limit 10 for update skip locked
  ), claimed as (
    update school_admin.admission_files f set state = 'cleaning',cleanup_lease_until = now() + interval '10 minutes'
    from picked where f.id = picked.id returning f.*
  )
  select c.id,c.school_id,c.campus_id,c.application_id,c.filename from claimed c;
$$;
create function school_admin.finish_expired_admission_file(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from school_admin.admission_files f where f.id = p_id and f.state = 'cleaning' for update;
  if not found then return; end if;
  delete from school_admin.admission_file_chunks where file_id = p_id;
  update school_admin.admission_files set state = 'expired',cleanup_lease_until = null where id = p_id;
end $$;
revoke all on function school_admin.claim_expired_admission_files(), school_admin.finish_expired_admission_file(uuid) from public;
grant execute on function school_admin.claim_expired_admission_files(), school_admin.finish_expired_admission_file(uuid) to school_admin_runtime;

-- The isolated PostgreSQL fixture does not install Supabase Storage. On the actual
-- Supabase stack create a dedicated private bucket and deny direct browser roles.
do $$
begin
  if to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null then
    insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
      values ('school-admissions-private','school-admissions-private',false,5242880,
        array['application/pdf','image/jpeg','image/png','image/webp'])
      on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
    execute 'create policy admission_files_direct_denial on storage.objects as restrictive for all to anon,authenticated
      using (bucket_id <> ''school-admissions-private'') with check (bucket_id <> ''school-admissions-private'')';
  end if;
end $$;
