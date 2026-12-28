# Announcements and notice board

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.7, §7.2–7.3 and §8.

## Entry points and boundaries

`/announcements` and calendar; `/api/v1/announcements` and `/notices`.

Validate audience school/campus/class/section against scoped records and separate approval of publication. Use private files, retention and sanitized exports.

## Requirements

- **FR-COM-001**. Create and search notices with title, description, scoped audience, optional 12 MiB approved file, valid expiry and draft/scheduled/published/withdrawn/expired lifecycle. Keep expired items out of feeds and clean up through scheduled jobs.
- **FR-COM-004**. Add management notice board/calendar, recipient-scoped publication events, office leave-review link and authorized contact records. Export minimal retained logs.

## Offline policy

Scoped cached metadata expires locally. Queued drafts and attachments are labeled pending until synced and approved.

## Acceptance scenarios

1. **Unit and API**. Reject inconsistent audience, past expiry, disallowed format and 12,582,913-byte attachment. Accept supported attachment at 12,582,912 bytes.
2. **Browser and jobs**. Schedule and expire a notice while app is closed. Verify active online and cached offline feeds exclude expired/withdrawn items; unauthorized campus cannot view it.
3. **API**. Recipient events target only verified scope, operator without publish permission cannot change state and retention export redacts unnecessary contact details.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
