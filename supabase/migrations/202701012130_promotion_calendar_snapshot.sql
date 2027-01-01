-- Historical approvals remain intact. Older unapproved previews lack a verified
-- calendar snapshot and must be regenerated before applying enrollment changes.
alter table school_admin.promotion_jobs
  add column source_starts_on date,
  add column source_ends_on date,
  add column target_starts_on date,
  add column target_ends_on date,
  add constraint promotion_calendar_snapshot check (
    (source_starts_on is null and source_ends_on is null and target_starts_on is null and target_ends_on is null)
    or
    (source_starts_on is not null and source_ends_on is not null and target_starts_on is not null and target_ends_on is not null
     and source_starts_on <= source_ends_on and source_ends_on < target_starts_on and target_starts_on <= target_ends_on)
  );
