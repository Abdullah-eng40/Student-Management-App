# Diary, homework, question bank and content

**Priority** P1/P2. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.6 and §7.1–7.3.

## Entry points and boundaries

`/diary`, `/question-bank` and admin content workspace; `/api/v1/diary`, `/question-bank`, `/papers` and authorized resource endpoints.

Admin-only creation and monitoring with authorized content and audience. Keep answer keys separate and audit approval. Review hosting/storage and rights before enabling resources.

## Requirements

- **FR-EXM-005**. Manage class/subject/date diary and homework/daily tests, due dates, attachments and draft/published/archived state. Report missing/unpublished diary and test completion.
- **FR-EXM-006**. Catalog school-authorized questions with topic/class/difficulty/type, marks, source/license and answer keys. Assemble constrained, duplicate-free paper drafts, human review and separately print keys.
- **FR-EXM-007**. Manage title, class/subject, approved link/file, publication/rights and retention for optional resources/videos. Keep this workspace administrative.

## Offline policy

Read approved metadata. Draft access follows the approved device projection. Publish/withdraw online.

## Acceptance scenarios

1. **API and browser**. Publish diary only to authorized class and reject mismatched subject/date. Record missing/unpublished diary separately from completed tests.
2. **Unit and API**. Flag duplicate bank item and out-of-bounds marks/difficulty. Printing student paper excludes answer key and cross-tenant questions. Audit explicit approval before publication.
3. **API**. Content defaults gated. Reject unauthorized link/file/media and enforce scoped withdrawal and retention.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
