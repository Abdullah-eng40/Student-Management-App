# Admissions, promotion and transfer certificates

**Priority** P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.2 and §7.1–7.2.

## Entry points and boundaries

`/admissions`, contextual student transfer/promotion views; `/api/v1/admissions` and `/promotions`.

Registrar records intake; authorized approver gates conversion or bulk rollover. Public admissions collection is outside the management release.

## Requirements

- **FR-STU-005**. Manage enquiry/application, document review, decisions, source/required fields, owner, history and letters. Convert an accepted application into exactly one enrollment/student.
- **FR-STU-006**. Preview and explicitly approve bulk year rollover with mappings, holds/repeat/graduation and conflicts. Keep historical enrollment. Print transfer/withdrawal certificates.

### Effective dates and bounded lists (review fixes)

- Advance rollover previews are allowed. Approval must not modify a student's enrollment or graduation status before the target academic year starts in the school's configured timezone. Revalidate the preview and selected enrollments at approval; preserve source history.
- Admissions search supports scoped, stable cursor pagination. The selected source-year rollover preview supports at least the PRD's 2,000-student baseline, with bounded validation and reviewable pages.

### Admission document policy (owner approved 1 January 2027)

- Admission attachments accept PDF, JPEG, PNG and WebP only, with an exact per-document maximum of 5,242,880 bytes (5 MiB). Upload in ordered authenticated chunks of at most 2,097,152 bytes; reject measured-size, checksum and signature mismatches, unsupported formats and expired staging.
- Authorized staff in the application's school/campus may retrieve finalized documents with same-origin private GET/HEAD/Range. Uploads are restricted to editable intake; a retry under the same operation and matching content must not create a duplicate. Staged objects are not readable. Keep finalized documents immutable, including after a decision; retention and replacement remain subject to the shared private-file policy.
- Test four real synthetic files at exactly the maximum, compare downloaded hashes, reject each +1 byte and verify anonymous, unauthorized role, cross-campus/school, changed replay, wrong-origin and cleanup cases. No live school records.

## Offline policy

Online approval and commit. Documents use private upload rules.

## Acceptance scenarios

1. **API and pgTAP**. Race repeated admission conversion requests. Verify one new stable student and enrollment. Reject conversion from rejected status or stale duplicate match.
2. **Browser and integration**. Preview mixed cohort rollover with repeat/hold/graduation/unmapped cases. Only approved rows move, past enrollments remain and certificates match the effective transfer.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
