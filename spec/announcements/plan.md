# Announcements and notice board implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [School onboarding, tenancy and access control](../tenancy-auth/spec.md), [Private storage, uploads and safe streaming](../private-files/spec.md) and [Trusted offline projection, outbox and sync](../offline-sync/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

Use the existing restricted database role, session store, and synthetic School A/A1, A2 and School B fixtures. The unreleased Notice tab keeps its existing scaffold. Extend the shared file routes to enforce the notice-specific policy while preserving admissions behavior. Add section-level and trusted offline verification as the corresponding dependencies land.

The online slice uses the existing school, campus, class, enrollment and membership records. The owner can create school-wide notices, the registrar can draft for their campus, and publication requires the existing approval capability. Recipients are snapshotted at publication from active scoped memberships for school and campus notices and from active enrollments for class notices. Section targets require the shared section catalog. Notice files use the shared staging and chunk routes with a separate private Storage bucket.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and API**. Reject inconsistent audience, past expiry, disallowed format and 12,582,913-byte attachment. Accept supported attachment at 12,582,912 bytes.
2. **Browser and jobs**. Schedule and expire a notice while app is closed. Verify active online and cached offline feeds exclude expired/withdrawn items; unauthorized campus cannot view it.
3. **API**. Recipient events target only verified scope, operator without publish permission cannot change state and retention export redacts unnecessary contact details.

### Initial test contracts

The names below are proposed test anchors within the PRD route groups. Keep behavior stable if the final transport or layout changes during implementation.

- The pure draft-validation seam in `src/lib/announcements-policy.ts` validates audience shape and future expiry. The server separately resolves campus, class and section relationships. API tests use `POST /api/v1/announcements` for idempotent `create`, `publish` and `withdraw` commands (publish includes the reviewed draft `version`; finalized attachment replacement increments it), and `GET` with `view=active` or `id` for scoped reads.
- Reuse `/api/v1/files/upload-sessions`, chunk upload, completion and authorized download with a notice reference. The boundary case sends an actual 12 MiB PDF in 2 MiB chunks and compares downloaded bytes. Include one byte over the limit, an unsupported MIME type and a MIME/signature mismatch.
- Until trusted offline storage is implemented, the active feed is online-only and fails closed; refresh on focus/reconnect and bounded foreground polling without persisting private data. A withdrawn notice is removed from the server feed immediately and from the open online view on reconciliation.
- Invoke the planned `/api/v1/internal/jobs/announcements` worker with the existing synthetic scheduler credential. Use server-time schedules with bounded polling. Test early runs, publication and expiry while no browser is open. The browser uses the production route and advances its own clock after switching offline.
- Use a synthetic registrar as the draft operator and a synthetic approver for publication. P1 tests use the `/api/v1/notices` route group for scoped publication events and the minimal retained-log export. Check that A1 recipients are present and A2 and B recipients are absent. Keep external delivery outside this suite.

### Run the test-first suites

With Node.js 22 and Chromium available, run `npm.cmd run test:announcements` on Windows. The existing acceptance runner creates fresh synthetic databases and loopback provider fixtures and selects the announcement test configs. Add `-- api` or `-- browser` to run a single group. PowerShell may need the installed Microsoft x64 runtime available on its PATH for the embedded PostgreSQL process. The new suites are opt-in while they contain expected failures.

## 2. Implement the feature

1. Add notice audience lifecycle, narrow recipient events and working expiry/cleanup jobs.
2. Build list, filters, drafts, review/preview, authorized publishing, notice calendar and retained export. Integrate validated file and cached metadata policy.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.

`ANNOUNCEMENTS_ENABLED` defaults to false. The announcement acceptance runner enables it on its isolated server. Production enablement requires the upstream academic section catalog, trusted-device workflow and remaining private-file validation gates. Configure a school-approved `NOTICE_LOG_RETENTION_DAYS` before enabling access to retained logs. The expiry worker uses the existing `CRON_SECRET` and will need a trusted scheduler after release approval.
