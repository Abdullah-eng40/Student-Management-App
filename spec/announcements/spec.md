# Announcements and notice board

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.7, §7.2–7.3 and §8.

## Entry points and boundaries

`/announcements` and calendar; `/api/v1/announcements` and `/notices`.

Validate audience school/campus/class/section against scoped records and separate approval of publication. Use private files, retention and sanitized exports.

For school notices, derive the school from the authenticated context. A campus audience names one campus. A class audience names its campus and class, and a section audience names its campus, class and section. Reject missing, contradictory or unrelated target IDs. Check that the actor is allowed to use the resolved audience before performing any mutation.

## Requirements

- **FR-COM-001**. Create and search notices with title, description, scoped audience, optional 12 MiB approved file, valid expiry and draft/scheduled/published/withdrawn/expired lifecycle. Keep expired items out of feeds and clean up through scheduled jobs.
- **FR-COM-004**. Add management notice board/calendar, recipient-scoped publication events, office leave-review link and authorized contact records. Export minimal retained logs.

Publication approval must reference the exact reviewed draft version, including the finalized attachment. Changing the title, description, expiry, audience or finalized attachment invalidates an older approval; a repeated identical committed approval returns its original outcome. The review displays the resolved class label where applicable.

The management listing may show authorized drafts and history. The active feed shows only notices published for the current audience with a publication time at or before the current time and an expiry strictly after it. A withdrawal removes a notice from the active feed immediately. The background worker processes due publications and expired notices even when the app is closed.

Notice attachments follow the shared private file service. Approve PDF, JPEG, PNG, GIF, WebP, DOC and DOCX up to and including 12,582,912 bytes. An upload must finish validation before the attachment is available for publication or download.

## Offline policy

Scoped cached metadata expires locally. Queued drafts and attachments are labeled pending until synced and approved.

The offline active feed must evaluate expiry against the device clock and exclude withdrawn notices already reconciled online. Retain an unexpired authorized notice in the offline acceptance fixture so an empty or unavailable page cannot pass the filter test. Publication requires an online, authorized commit.

## Acceptance scenarios

1. **Unit and API**. Reject inconsistent audience, past expiry, disallowed format and 12,582,913-byte attachment. Accept supported attachment at 12,582,912 bytes.
2. **Browser and jobs**. Schedule and expire a notice while app is closed. Verify active online and cached offline feeds exclude expired/withdrawn items; unauthorized campus cannot view it.
3. **API**. Recipient events target only verified scope, operator without publish permission cannot change state and retention export redacts unnecessary contact details.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
